/*
 * aiClient.js — AI 接入层（接入 AI，数据给 AI 分析，AI 也能操作软件，自备 key 和站点）。
 *
 * 定位（零外发红线的边界）：
 * - 本项目其余部分零外发。AI 是唯一对外网络出口，且必须"用户自备"——
 * 用户在设置里填自己的 endpoint + apiKey，请求直连用户指定站点，本项目服务器不中转、不记录。
 * - 默认关闭。不填 key 就没有任何网络请求。key 只存本地 localStorage，不上传任何地方。
 *
 * 两种能力：
 * 1. 分析（chat）：把当前输入/解码结果作为上下文发给 AI，让它帮判断编码类型 / 找 flag 思路。
 * 2. 操作（tools）：以"函数调用"形式暴露工具箱能力给 AI（列分类 / 列 op / 查参数 / 识别 / 跑 op / 一键解码）
 * AI 返回要调用的工具 + 参数，本层在本地执行后把结果回灌——AI 操作软件，动作全在本地。
 *
 * 提供方：内置一个 OpenAI 兼容 provider（大多数自托管/中转站点都兼容 /v1/chat/completions）
 * 插件可通过 ctx.registerAiProvider 注册更多形状。
 */
import { MCP_TOOLS, callMcpTool } from "./mcpBridge.js";
import { allAiProviders } from "./pluginHost.js";

const STORE = "ebctf_ai_config"; // { providerId, endpoint, model } — apiKey 仅留会话内存，严禁落盘
const DEFAULT_AI_TIMEOUT_MS = 60_000;
let _sessionApiKey = "";

function validateAiEndpoint(rawEndpoint) {
  const s = String(rawEndpoint || "").trim();
  if (!s) throw new Error("未配置 AI endpoint");
  let u;
  try { u = new URL(s); } catch { throw new Error("AI endpoint 不是合法 URL"); }
  const isLoopback = u.hostname === "127.0.0.1" || u.hostname === "localhost" || u.hostname === "[::1]";
  if (u.protocol !== "https:" && !(u.protocol === "http:" && isLoopback)) {
    throw new Error("安全限制：AI endpoint 仅允许 HTTPS（本机回环 127.0.0.1/localhost 除外）");
  }
  return u.href.replace(/\/+$/, "");
}

function buildChatCompletionsUrl(rawEndpoint) {
  const base = validateAiEndpoint(rawEndpoint);
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/\/v1$/i.test(base)) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

/** 读取用户本地 AI 配置（apiKey 仅取会话内存，顺手清除历史残留的明文 apiKey）。 */
export function getAiConfig() {
  const base = { providerId: "openai-compat", endpoint: "", apiKey: _sessionApiKey, model: "" };
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if ("apiKey" in parsed && parsed.apiKey) {
          const clean = {
            providerId: String(parsed.providerId || "openai-compat"),
            endpoint: String(parsed.endpoint || ""),
            model: String(parsed.model || ""),
          };
          try { localStorage.setItem(STORE, JSON.stringify(clean)); } catch { /* 隐私模式忽略 */ }
        }
        return {
          providerId: String(parsed.providerId || "openai-compat"),
          endpoint: String(parsed.endpoint || ""),
          apiKey: _sessionApiKey,
          model: String(parsed.model || ""),
        };
      }
    }
  } catch { /* 忽略 */ }
  return base;
}

/** 保存 AI 非敏感配置到本地（apiKey 仅保存于当前会话内存，严禁写入 localStorage）。 */
export function setAiConfig(cfg) {
  const c = cfg && typeof cfg === "object" ? cfg : {};
  if ("apiKey" in c) _sessionApiKey = String(c.apiKey || "");
  const persisted = {
    providerId: String(c.providerId || "openai-compat"),
    endpoint: String(c.endpoint || ""),
    model: String(c.model || ""),
  };
  try { localStorage.setItem(STORE, JSON.stringify(persisted)); } catch { /* 隐私模式忽略 */ }
}

/** 是否已配置可用（endpoint + apiKey 都填了）。未配置时 UI 灰置、绝不发请求。 */
export function isAiReady() {
  const c = getAiConfig();
  return !!(c.endpoint && c.apiKey);
}

// ---------- 内置 OpenAI 兼容 provider ----------

const OPENAI_COMPAT = {
  id: "openai-compat",
  label: "OpenAI 兼容 (/v1/chat/completions)",
 /**
 * @param {Array<{role:string,content:string}>} messages
 * @param {{model?:string, tools?:any[], signal?:AbortSignal, temperature?:number, timeoutMs?:number}} opts
 */
  async chat(messages, opts = {}) {
    const cfg = getAiConfig();
    if (!cfg.endpoint || !cfg.apiKey) throw new Error("未配置 AI endpoint / apiKey");
    const url = buildChatCompletionsUrl(cfg.endpoint);
    const body = {
      model: opts.model || cfg.model || "gpt-4o-mini",
      messages,
      temperature: opts.temperature ?? 0.2,
    };
    if (opts.tools && opts.tools.length) {
      body.tools = opts.tools;
      body.tool_choice = "auto";
    }
    const timeoutMs = Number.isFinite(opts.timeoutMs) && opts.timeoutMs > 0 ? opts.timeoutMs : DEFAULT_AI_TIMEOUT_MS;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new Error(`AI 请求超时（${timeoutMs}ms）`)), timeoutMs);
    const onExternalAbort = () => ctrl.abort(opts.signal?.reason);
    if (opts.signal) {
      if (opts.signal.aborted) { clearTimeout(timer); ctrl.abort(opts.signal.reason); }
      else opts.signal.addEventListener("abort", onExternalAbort, { once: true });
    }
    let resp;
    try {
      resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
      if (opts.signal) opts.signal.removeEventListener("abort", onExternalAbort);
    }
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      throw new Error(`AI 请求失败 ${resp.status}：${errText.slice(0, 200)}`);
    }
    const data = await resp.json();
    return data.choices && data.choices[0] ? data.choices[0].message : null;
  },
};

/** 全部可用 provider = 内置 + 插件注册的。 */
export function listProviders() {
  return [OPENAI_COMPAT, ...allAiProviders().filter((p) => p && typeof p.chat === "function")];
}

function getProvider(id) {
  return listProviders().find((p) => p.id === id) || OPENAI_COMPAT;
}

// ---------- AI 可调用的工具（AI 操作软件的能力面，全部本地执行） ----------

/**
 * 暴露给 AI 的工具集（OpenAI function-calling 形状），从 MCP 单一事实源派生。
 * 浏览器端无文件系统权限，不向远端 AI 暴露 `ebctf_read_file`。
 */
const BROWSER_BLOCKED_AI_TOOLS = new Set(["ebctf_read_file"]);
export const AI_TOOLS = MCP_TOOLS
  .filter((t) => !BROWSER_BLOCKED_AI_TOOLS.has(t.name))
  .map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.inputSchema },
  }));

/** 在本地执行 AI 请求的工具调用，转发给 MCP 后把 content 拍平成字符串回灌给 AI。 */
export async function execAiTool(name, args, opts = {}) {
  if (BROWSER_BLOCKED_AI_TOOLS.has(name)) {
    return JSON.stringify({ code: "EBCTF_AI_TOOL_BLOCKED", message: `浏览器端 AI 不可调用 ${name}` });
  }
  const result = await callMcpTool(name, args || {}, { signal: opts.signal });
  return result.content?.[0]?.text ?? "";
}

/**
 * 一轮"AI 操作软件"对话：发消息 → 若 AI 要调工具则本地执行并回灌 → 直到 AI 给出最终文本。
 * @param {Array} messages 对话历史（含 system/user）
 * @param {{model?:string, maxToolRounds?:number, signal?:AbortSignal, onStep?:(info:object)=>void}} opts
 * @returns {Promise<{content:string, messages:Array}>}
 */
export async function chatWithTools(messages, opts = {}) {
  const provider = getProvider(getAiConfig().providerId);
  const maxRounds = opts.maxToolRounds ?? 5;
  const convo = [...messages];
  for (let round = 0; round < maxRounds; round++) {
    const msg = await provider.chat(convo, { model: opts.model, tools: AI_TOOLS, signal: opts.signal });
    if (!msg) break;
    convo.push(msg);
    const calls = msg.tool_calls || [];
    if (!calls.length) {
      return { content: msg.content || "", messages: convo };
    }
 // 本地执行每个工具调用，把结果回灌
    for (const call of calls) {
      let args = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch { /* 参数非法当空 */ }
      opts.onStep?.({ tool: call.function.name, args });
      const result = await execAiTool(call.function.name, args, { signal: opts.signal });
      convo.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }
 // 达到工具轮次上限仍未收敛：返回最后一条有内容的助手消息
  const last = [...convo].reverse().find((m) => m.role === "assistant" && m.content);
  return { content: last ? last.content : "（AI 未返回最终结果）", messages: convo };
}

/** 纯分析（不给工具）：把上下文发给 AI 要一段解读。 */
export async function analyzeWithAi(userText, contextText, opts = {}) {
  const provider = getProvider(getAiConfig().providerId);
  const messages = [
    { role: "system", content: "你是 CTF 编解码助手。根据用户提供的数据，判断可能的编码/加密类型，并给出下一步解题思路。简洁中文回答。" },
    { role: "user", content: `${userText}\n\n---数据---\n${contextText}` },
  ];
  const msg = await provider.chat(messages, { model: opts.model, signal: opts.signal });
  return msg ? (msg.content || "") : "";
}
