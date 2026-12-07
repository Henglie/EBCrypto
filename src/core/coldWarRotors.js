/*
 * coldWarRotors.js — 冷战时期高级机电转轮密码机（cat:'classic'）
 *
 * 包含两台标志性冷战多转子密码机的纯净室（Apache-2.0）实现：
 * 1. fialka — 苏联 Фиалка М-125 / M-125-3（Fialka，“紫罗兰”，1956–1990s）
 *    - 30 触点西里尔字母表 АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЫЬЮЯЙ，并内置 30 符号拉丁映射与
 *      M-125-3MR2 华约拉丁键盘映射。
 *    - 内置 Crypto Museum 公开测绘的四套真实历史 10 转子接线及推进阻挡销（Advance Blocking Pins）：
 *      3K（波兰，默认）、68（苏联本土）、6K（捷克斯洛伐克）、5K（匈牙利），
 *      及 M-125-3MR2 键盘/入口盘/反射器接线。
 *    - 交替反向不规则步进：偶数位转子 2→4→6→8→10 顶面向背离键盘方向递减（啮合偏置 18），
 *      奇数位转子 9→7→5→3→1 顶面向朝向键盘方向递增（啮合偏置 21）；转子 2 与转子 9 每字符必进，
 *      其余转子由上游转子阻挡销决定是否被阻止步进（与 Perera & Hamer 2005 实机 20 步实测表逐位一致）。
 *    - 魔术电路（Dreipunktschaltung / Magic Circuit）：反射器孤立 13 号触点实现明文直通
 *      （每字符精确 1/30 概率加密为自身），并将 16–18–24 接入三点晶体管循环器（加密 16→18→24→16，
 *      解密 16→24→18→16），使机器呈非自反双向加解密。
 *    - 支持 10 转子顺序、初始窗口位、PROTON-2 可调外环/可拆卸可翻转线芯设置，以及 30 通道打孔卡插线板。
 *    - 诚实说明：本实现覆盖标准 30 符号模式（西里尔 / 拉丁 / 华约键盘），未包含 M-125-3 专用的 10 键纯数字
 *      再入切换电路（30↔10 NumLock 硬件支路）。
 *
 * 2. kl7 — 美国/北约 TSEC/KL-7（ADONIS / POLLUX，1953–1983，常见笔误别名 K7-L）
 *    - 8 转子转子篮（KLK-7），其中第 4 位为静止宽环转子，其余 7 个转子（槽位 1,2,3,5,6,7,8）
 *      由 11 个 36 位塑料缺口环（Notch Rings 1–11）经 KLA-7 开关逻辑矩阵（2021 年解密原始电路验证）
 *      驱动不规则步进，数学保证每次按键至少有 2 个转子前进。
 *    - 36 触点与 Albert W. Small 再入原理（Re-entry / Re-flexing）：26 字母触点 + 10 再入回环触点，
 *      端板接线按公开实机端板表 QP0NFC3YOM9GR8UI7BH2VTW6XS4JLZ5DKEA1，信号最多经 11 遍转子组严格
 *      双射穿出，保证 26 字母加解密完全无损可逆。
 *    - 支持纯 26 字母无损双射模式（raw，默认）与原机键盘寄宿模式（kl7：Z→X、空格→Z、J→Y、FIG→J、
 *      V/LET→V、数字 1234567890↔QWERTYUIOP），并支持通过 customWirings 自定义任意转子接线、缺口环与端板。
 *    - 诚实说明（关键红线）：真实服役期间的 NSA 物理转子线芯与秘密缺口环在退役销毁/去密化过程中已移除，
 *      原机秘密线芯从未公开；本纯净室实现采用公开历史研究界与仿真器通用的 13 转子池（A–M）36 触点双射接线
 *      与 1–11 号 36 位缺口环配置表以实现互操作验证，同时开放完整自定义接线入口。
 */

import { register } from "./registry.js";

const mod = (n, m) => ((n % m) + m) % m;

function invertPerm(perm) {
  const inv = new Array(perm.length);
  for (let i = 0; i < perm.length; i++) inv[perm[i]] = i;
  return inv;
}

function toZeroBased(arr1) {
  return arr1.map((v) => v - 1);
}

// ============================================================
// 一、Фиалка М-125 (Fialka M-125 / M-125-3)
// ============================================================

const FIALKA_CYRILLIC = "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЫЬЮЯЙ"; // 30 触点标准俄文字母序
const FIALKA_LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234";     // 30 符号位置一一对应拉丁映射
const FIALKA_LATIN_CZ = "FADULT5PBRKVZJGHCNE7QWXIOSM8Y2";  // M-125-3MR2 华约/捷克键盘拉丁映射

// M-125-3MR2 机内固定接线（1-based 列表，来源：Crypto Museum fialka_xml.zip）
const FIALKA_KEYBOARD_WIRING = toZeroBased([
  17, 25, 30, 14, 26, 21, 6, 19, 1, 15, 29, 20, 4, 28, 24,
  2, 22, 23, 18, 12, 7, 5, 27, 8, 10, 9, 16, 13, 11, 3,
]);
const FIALKA_KEYBOARD_INV = invertPerm(FIALKA_KEYBOARD_WIRING);

const FIALKA_ENTRY_DISC = toZeroBased([
  28, 14, 20, 24, 2, 16, 1, 10, 21, 11, 17, 13, 19, 30, 5,
  6, 8, 15, 23, 25, 27, 18, 3, 29, 26, 12, 22, 7, 9, 4,
]);
const FIALKA_ENTRY_DISC_INV = invertPerm(FIALKA_ENTRY_DISC);

// 反射器 + 魔术电路（Dreipunktschaltung）：
// 13 对互逆配对 + 13 号触点自反（明文直通，1/30 概率自加密）+ 16/18/24 三点循环器
const FIALKA_REFLECTOR_CODING = toZeroBased([
  23, 6, 20, 28, 14, 2, 12, 17, 22, 11, 10, 7, 13, 5, 29,
  18, 8, 24, 27, 3, 25, 9, 1, 16, 21, 30, 19, 4, 15, 26,
]);
const FIALKA_REFLECTOR_DECODING = toZeroBased([
  23, 6, 20, 28, 14, 2, 12, 17, 22, 11, 10, 7, 13, 5, 29,
  24, 8, 16, 27, 3, 25, 9, 1, 18, 21, 30, 19, 4, 15, 26,
]);

function makePinMask(pins1Based) {
  let mask = 0;
  for (const p of pins1Based) mask |= 1 << (p - 1);
  return mask;
}

function buildFialkaSeries(rawRotors) {
  return rawRotors.map(([wiring1, pins1]) => {
    const wiring = toZeroBased(wiring1);
    return {
      wiring,
      inv: invertPerm(wiring),
      pins: pins1.slice(),
      pinMask: makePinMask(pins1),
    };
  });
}

// 四套 Crypto Museum 实机测绘 10 转子系列（每轮 30 触点接线 + 推进阻挡销位）
const FIALKA_SERIES = {
  "3K": buildFialkaSeries([
    [[23,22,3,7,4,8,16,6,10,20,15,17,24,9,30,12,25,11,1,28,27,5,29,26,2,18,21,14,13,19], [2,5,10,11,13,15,17,18,21,22,25,27,29]],
    [[3,24,20,2,6,21,26,7,18,4,17,23,15,19,10,30,13,28,29,11,9,25,1,14,22,8,27,5,12,16], [3,5,7,11,13,15,16,17,18,19,20,22,23,25,28,29,30]],
    [[20,5,7,15,21,27,4,1,22,17,23,13,30,6,26,10,16,14,19,18,29,24,3,12,9,11,2,28,8,25], [1,9,16,18,22,25,29]],
    [[16,21,28,11,27,3,15,12,24,30,9,17,4,20,25,8,1,29,19,18,14,10,5,23,26,7,6,22,2,13], [1,3,4,5,6,7,9,10,12,14,15,16,17,19,20,21,22,23,24,26,27,28,30]],
    [[18,15,1,22,19,16,29,8,17,4,3,14,6,30,23,5,26,13,25,10,12,21,27,20,7,11,24,9,2,28], [3,5,7,8,14,17,23]],
    [[9,14,13,20,24,8,2,6,5,19,11,28,30,3,18,15,7,25,16,1,12,23,27,29,17,10,21,4,22,26], [4,9,12,17,18,19,20,23,25,26,27,28,30]],
    [[7,9,5,26,6,4,19,3,8,28,22,12,21,24,23,10,13,1,16,29,2,25,27,15,18,11,14,17,30,20], [1,3,4,5,6,7,8,10,11,12,13,14,15,18,20,21,22,23,25,26,27,28,30]],
    [[29,27,15,13,8,2,25,12,6,23,9,18,24,1,14,21,17,10,3,11,22,7,16,4,19,26,5,30,28,20], [4,11,12,13,22,25,30]],
    [[5,19,2,27,20,26,7,11,16,18,3,13,4,23,28,21,6,24,29,30,15,17,9,12,8,22,25,10,1,14], [1,2,3,4,6,8,11,12,14,16,21,22,23,24,25,26,29]],
    [[20,24,8,25,19,1,17,5,15,27,9,12,22,10,18,3,16,30,4,14,7,23,11,2,29,26,28,21,6,13], [5,8,11,13,14,15,20,21,24,25,27,28,29]],
  ]),
  "68": buildFialkaSeries([
    [[4,9,7,27,19,22,24,30,3,5,2,18,11,1,20,23,26,14,29,28,10,15,6,21,25,16,8,13,17,12], [2,3,5,8,10,11,13,14,15,18,19,22,23,24,27,28,29]],
    [[15,23,29,5,8,18,30,10,28,14,26,11,21,4,20,13,25,12,24,3,2,17,9,22,1,19,7,16,6,27], [1,3,4,5,6,8,9,12,13,14,15,16,18,19,20,21,23,24,25,26,27,29,30]],
    [[5,25,14,4,29,1,27,13,22,16,7,11,20,15,30,2,19,26,17,23,3,10,24,8,12,18,6,9,28,21], [5,8,10,14,17,19,22,23,24,26,27]],
    [[20,23,18,21,13,15,12,1,19,26,17,30,7,25,14,10,29,8,9,4,22,5,27,16,2,6,11,28,24,3], [2,4,5,6,7,9,10,12,13,14,15,16,18,21,22,23,27,29,30]],
    [[5,20,8,10,4,14,23,27,30,24,9,13,6,26,12,1,11,25,2,7,17,3,16,18,28,21,29,15,19,22], [3,4,6,7,11,13,22]],
    [[27,18,2,5,16,10,19,29,28,12,9,4,26,21,25,1,11,6,7,20,17,15,13,30,22,24,14,23,8,3], [1,7,9,10,11,12,15,17,18,19,20,21,24,25,28,29,30]],
    [[26,30,29,3,16,6,14,11,10,24,2,5,22,19,12,25,21,20,27,8,13,4,9,28,1,15,7,18,23,17], [1,2,3,4,9,13,15,16,22,23,25,26,28]],
    [[8,26,16,12,24,7,22,10,21,27,15,9,4,14,18,25,5,13,29,6,2,20,11,17,1,23,19,3,28,30], [6,10,18,20,25,26,29]],
    [[18,17,5,12,2,28,26,19,16,23,20,3,29,24,15,10,22,21,7,9,8,4,27,14,1,25,11,13,30,6], [2,7,8,9,10,12,20,24,25,28,29]],
    [[10,8,24,27,2,5,7,11,4,6,12,30,23,18,26,15,29,13,3,25,28,16,1,22,14,9,21,20,19,17], [2,3,5,6,7,12,14,15,17,23,26]],
  ]),
  "6K": buildFialkaSeries([
    [[13,22,8,18,20,12,28,4,15,27,3,5,16,14,23,26,1,25,17,11,30,10,24,7,6,21,29,2,9,19], [1,2,3,5,7,11,13,14,16,17,19,20,22,23,24,25,27,29,30]],
    [[20,8,5,15,4,28,21,1,24,13,29,12,14,23,25,7,9,30,27,3,11,18,17,19,22,10,2,26,6,16], [6,8,13,16,18,20,22,24,25,27,29]],
    [[29,11,4,22,24,16,18,2,23,3,17,8,20,5,28,12,15,26,30,7,21,19,13,10,27,25,9,1,14,6], [4,8,12,18,21,27,29]],
    [[4,12,19,29,24,23,7,30,15,1,20,14,18,2,16,27,10,25,17,28,6,21,11,8,22,5,9,3,26,13], [1,3,6,7,8,10,11,12,13,14,18,19,20,21,23,25,26,27,29]],
    [[18,2,15,7,20,28,8,13,23,12,19,27,4,24,10,14,11,6,30,3,17,26,22,1,29,25,16,21,5,9], [10,13,18,22,24,29,30]],
    [[16,4,14,24,23,19,30,3,1,8,27,13,9,5,29,10,15,26,22,7,25,17,20,11,2,6,21,28,18,12], [3,6,7,8,12,13,14,18,19,20,21,22,24,25,26,28,30]],
    [[26,23,7,5,13,8,24,30,29,20,22,9,12,10,25,16,3,21,19,18,4,1,28,27,6,2,15,17,11,14], [1,2,3,7,8,9,15,16,17,19,21,22,23,24,25,26,29]],
    [[16,22,14,30,24,15,17,20,4,7,27,12,6,13,25,21,1,5,26,8,11,23,29,28,3,18,10,19,2,9], [2,3,7,8,20,24,26,27,28,29,30]],
    [[12,1,17,29,6,4,7,11,15,3,21,25,9,26,30,13,22,20,10,24,27,14,28,23,2,5,19,18,16,8], [2,5,6,11,18,22,25]],
    [[9,21,8,16,25,5,20,22,4,27,14,19,1,15,30,2,10,17,7,24,12,18,29,3,23,6,13,28,26,11], [1,2,3,5,6,8,9,10,12,13,14,15,16,18,19,20,22,23,24,26,27,29,30]],
  ]),
  "5K": buildFialkaSeries([
    [[13,11,10,15,1,20,24,2,4,9,27,17,26,3,12,8,5,16,19,22,23,28,14,25,18,6,30,29,7,21], [1,2,3,4,6,10,11,14,15,19,26]],
    [[6,19,22,1,21,13,28,26,30,10,9,7,12,23,17,24,25,8,20,16,4,2,15,5,18,29,3,27,11,14], [4,6,8,11,14,16,23]],
    [[25,15,28,7,19,18,14,10,24,6,16,9,4,20,3,27,22,5,8,29,1,12,21,23,17,26,13,2,30,11], [1,5,11,16,23,28,29]],
    [[23,3,24,13,4,26,18,15,11,6,29,22,25,7,9,21,20,2,14,17,19,30,8,10,12,1,16,28,5,27], [2,4,11,16,18,21,28]],
    [[16,22,9,2,6,5,1,12,4,17,14,21,18,15,28,27,8,11,29,3,25,10,19,26,23,13,24,20,7,30], [2,4,6,8,12,13,14,18,21,23,28]],
    [[10,6,8,20,23,27,26,4,29,18,17,21,24,11,14,28,1,5,13,12,22,3,16,19,7,9,25,30,2,15], [4,5,6,7,10,14,17,22,25,28,29]],
    [[21,30,26,3,16,28,20,9,25,1,7,17,10,6,27,23,12,2,22,24,14,11,8,4,19,5,13,15,29,18], [1,6,7,10,11,12,14,18,21,22,25,29,30]],
    [[24,17,11,20,30,29,19,10,7,21,6,18,2,1,5,13,27,12,15,25,4,23,14,28,9,3,26,16,8,22], [1,2,4,6,8,9,10,11,13,14,16,17,19,22,23,24,25,28,29]],
    [[17,9,2,4,20,27,16,10,21,7,15,29,26,25,18,14,11,30,22,12,28,23,13,8,1,6,5,3,24,19], [2,3,6,7,10,11,12,13,15,18,22,23,24,25,28,29,30]],
    [[2,12,5,8,13,29,10,19,25,24,16,7,22,27,26,28,30,6,4,9,11,18,17,23,1,3,14,20,15,21], [3,4,7,10,11,12,13,14,15,17,18,19,21,22,23,26,27,29,30]],
  ]),
};

function parseFialkaIndexToken(tok, label) {
  const s = String(tok).trim().toUpperCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (n < 1 || n > 30) throw new Error(`${label} 数值须在 1..30 之间，收到 "${tok}"`);
    return n - 1;
  }
  if (s.length === 1) {
    const ci = FIALKA_CYRILLIC.indexOf(s);
    if (ci >= 0) return ci;
    const li = FIALKA_LATIN.indexOf(s);
    if (li >= 0) return li;
  }
  throw new Error(`${label} 包含非法符号 "${tok}"（支持西里尔 30 字母、拉丁 A-Z/1-4 或数字 1..30）`);
}

function parseFialka10Positions(raw, fallback, label) {
  const s = String(raw == null || raw === "" ? fallback : raw).trim().toUpperCase();
  if (/[\s,;]+/.test(s)) {
    const parts = s.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 10) throw new Error(`${label} 需要 10 个位置，当前 ${parts.length} 个`);
    return parts.map((p) => parseFialkaIndexToken(p, label));
  }
  const chars = [...s];
  if (chars.length !== 10) throw new Error(`${label} 需要 10 个字符（或空格分隔的 10 个数字），当前 ${chars.length} 个`);
  return chars.map((ch) => parseFialkaIndexToken(ch, label));
}

function parseFialkaRotorOrder(raw) {
  const s = String(raw == null || raw === "" ? "1 2 3 4 5 6 7 8 9 10" : raw).trim().toUpperCase();
  const tokens = /[\s,;]+/.test(s) ? s.split(/[\s,;]+/).filter(Boolean) : [...s];
  if (tokens.length !== 10) throw new Error(`Fialka 转子顺序需要 10 个转子编号（1..10 或 А..К），当前 ${tokens.length} 个`);
  const order = [];
  const seen = new Set();
  for (const tok of tokens) {
    let idx = -1;
    if (/^\d+$/.test(tok)) {
      const n = Number(tok);
      if (n >= 1 && n <= 10) idx = n - 1;
    } else if (tok.length === 1) {
      const ci = FIALKA_CYRILLIC.slice(0, 10).indexOf(tok);
      if (ci >= 0) idx = ci;
      else {
        const li = "ABCDEFGHIJ".indexOf(tok);
        if (li >= 0) idx = li;
      }
    }
    if (idx < 0) throw new Error(`Fialka 转子编号 "${tok}" 非法（须为 1..10、А..К 或 A..J）`);
    if (seen.has(idx)) throw new Error(`Fialka 转子编号 "${tok}" 重复，10 个转子必须互不相同`);
    seen.add(idx);
    order.push(idx);
  }
  return order;
}

function parseFialkaCoreSettings(raw, rotorOrder, seriesRotors) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) {
    return rotorOrder.map((rIdx) => ({
      wiring: seriesRotors[rIdx].wiring,
      inv: seriesRotors[rIdx].inv,
    }));
  }
  const tokens = s.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length !== 10) {
    throw new Error(`Fialka PROTON-2 线芯设置需留空或填 10 项（格式 core:side:offset），当前 ${tokens.length} 项`);
  }
  const seenCore = new Set();
  return tokens.map((tok, slot) => {
    const parts = tok.split(":");
    if (parts.length !== 3) {
      throw new Error(`PROTON-2 线芯第 ${slot + 1} 项 "${tok}" 格式应为 core(1..10):side(1|2):offset(1..30)`);
    }
    const coreNum = Number(parts[0]);
    const side = Number(parts[1]);
    const off = parseFialkaIndexToken(parts[2], `线芯第 ${slot + 1} 项偏移`);
    if (!Number.isInteger(coreNum) || coreNum < 1 || coreNum > 10) {
      throw new Error(`PROTON-2 线芯编号 "${parts[0]}" 须为 1..10`);
    }
    if (seenCore.has(coreNum)) throw new Error(`PROTON-2 线芯编号 ${coreNum} 重复`);
    seenCore.add(coreNum);
    if (side !== 1 && side !== 2) throw new Error(`PROTON-2 线芯方向 "${parts[1]}" 须为 1（正向）或 2（翻转）`);

    const base = seriesRotors[coreNum - 1];
    const baseWiring = side === 1
      ? base.wiring
      : Array.from({ length: 30 }, (_, c) => mod(-base.inv[mod(-c, 30)], 30));
    const rotated = Array.from({ length: 30 }, (_, c) => mod(baseWiring[mod(c - off, 30)] + off, 30));
    return { wiring: rotated, inv: invertPerm(rotated) };
  });
}

function parseFialkaCard(raw) {
  const s = String(raw == null ? "" : raw).trim().toUpperCase();
  if (!s) {
    const id = Array.from({ length: 30 }, (_, i) => i);
    return { fwd: id, inv: id };
  }
  let perm;
  if (/[\s,;]+/.test(s)) {
    const parts = s.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 30) throw new Error(`Fialka 打孔卡（Kommutator）需要 30 个通道值，当前 ${parts.length} 个`);
    perm = parts.map((p) => parseFialkaIndexToken(p, "打孔卡"));
  } else {
    const chars = [...s];
    if (chars.length !== 30) throw new Error(`Fialka 打孔卡需要 30 个不重复字符，当前 ${chars.length} 个`);
    perm = chars.map((ch) => parseFialkaIndexToken(ch, "打孔卡"));
  }
  if (new Set(perm).size !== 30) throw new Error("Fialka 打孔卡映射必须为 30 触点严格双射（不能重复）");
  return { fwd: perm, inv: invertPerm(perm) };
}

function resolveFialkaAlphabet(charset, text) {
  const mode = String(charset || "auto").toLowerCase();
  if (mode === "cyrillic") return FIALKA_CYRILLIC;
  if (mode === "latin") return FIALKA_LATIN;
  if (mode === "latin_cz") return FIALKA_LATIN_CZ;
  if (mode === "auto") {
    const up = String(text || "").toUpperCase();
    for (const ch of up) {
      if (FIALKA_CYRILLIC.includes(ch)) return FIALKA_CYRILLIC;
    }
    return FIALKA_LATIN;
  }
  throw new Error(`未知 Fialka 字符集模式 "${charset}"`);
}

/**
 * Fialka M-125 单步推进（就地更新 pos[0..9]）。
 * - 偶数位（槽位 1,3,5,7,9 => 转子 2,4,6,8,10）：转子 2 必进；阻挡销啮合位 +17 (1-based 18)，递减步进。
 * - 奇数位（槽位 8,6,4,2,0 => 转子 9,7,5,3,1）：转子 9 必进；阻挡销啮合位 +20 (1-based 21)，递增步进。
 */
function fialkaStep(pos, ringSettings, pinMasks) {
  const advance = new Array(10).fill(false);

  advance[1] = true;
  for (const idx of [1, 3, 5, 7]) {
    const body = mod(pos[idx] - ringSettings[idx], 30);
    const checkBit = mod(body + 17, 30); // base A -> pos 18 (bit 17)
    if ((pinMasks[idx] & (1 << checkBit)) !== 0) break;
    advance[idx + 2] = true;
  }

  advance[8] = true;
  for (const idx of [8, 6, 4, 2]) {
    const body = mod(pos[idx] - ringSettings[idx], 30);
    const checkBit = mod(body + 20, 30); // base A -> pos 21 (bit 20)
    if ((pinMasks[idx] & (1 << checkBit)) !== 0) break;
    advance[idx - 2] = true;
  }

  for (let i = 0; i < 10; i++) {
    if (!advance[i]) continue;
    pos[i] = i % 2 === 1 ? mod(pos[i] - 1, 30) : mod(pos[i] + 1, 30);
  }
}

function fialkaProcess(text, params = {}, decodeMode = false) {
  const seriesKey = String(params.series || "3K").toUpperCase();
  const seriesRotors = FIALKA_SERIES[seriesKey];
  if (!seriesRotors) throw new Error(`未知 Fialka 转子系列 "${seriesKey}"（支持 3K / 68 / 6K / 5K）`);

  const rotorOrder = parseFialkaRotorOrder(params.rotorOrder);
  const pos = parseFialka10Positions(params.startPos, "АААААААААА", "初始窗口位");
  const ringSettings = parseFialka10Positions(params.ringSettings, "АААААААААА", "外环设置");
  const cores = parseFialkaCoreSettings(params.coreSettings, rotorOrder, seriesRotors);
  const card = parseFialkaCard(params.card);
  const pinMasks = rotorOrder.map((rIdx) => seriesRotors[rIdx].pinMask);
  const reflector = decodeMode ? FIALKA_REFLECTOR_DECODING : FIALKA_REFLECTOR_CODING;

  const input = String(text == null ? "" : text);
  const alphabet = resolveFialkaAlphabet(params.charset, input);
  const strict = Boolean(params.strict);

  let out = "";
  for (const ch of input) {
    const up = ch.toUpperCase();
    const symIdx = alphabet.indexOf(up);
    if (symIdx < 0) {
      if (strict) throw new Error(`Fialka 当前字符集不含字符 "${ch}"`);
      out += ch;
      continue;
    }

    // 信号流：Keyboard -> Card(Kommutator) -> EntryDisc -> Rotor 10..1 -> Reflector/MagicCircuit -> Rotor 1..10^-1 -> EntryDisc^-1 -> Card^-1 -> Keyboard^-1
    let sig = FIALKA_ENTRY_DISC[card.fwd[FIALKA_KEYBOARD_WIRING[symIdx]]];
    for (let slot = 9; slot >= 0; slot--) {
      const shift = mod(pos[slot] - ringSettings[slot], 30);
      sig = mod(cores[slot].wiring[mod(sig + shift, 30)] - shift, 30);
    }
    sig = reflector[sig];
    for (let slot = 0; slot <= 9; slot++) {
      const shift = mod(pos[slot] - ringSettings[slot], 30);
      sig = mod(cores[slot].inv[mod(sig + shift, 30)] - shift, 30);
    }
    const outIdx = FIALKA_KEYBOARD_INV[card.inv[FIALKA_ENTRY_DISC_INV[sig]]];
    out += alphabet[outIdx];

    // 字符加解密后推进转子（Antal & Zajac 2015 / Crypto Museum）
    fialkaStep(pos, ringSettings, pinMasks);
  }
  return out;
}

// ============================================================
// 二、TSEC/KL-7 (ADONIS / POLLUX，别名 K7-L)
// ============================================================

// 真实物理 KL-7 字母环 36 位布局（26 字母 + 10 空白位，带 "+" 表示字母后的空白位）
const KL7_ALPHA_RING = Object.freeze([
  "A", "B", "B+", "C", "D", "E", "E+", "F", "G", "G+",
  "H", "I", "J", "J+", "K", "L", "M", "M+", "N", "O",
  "O+", "P", "Q", "R", "R+", "S", "T", "T+", "U", "V",
  "W", "W+", "X", "Y", "Z", "Z+",
]);

// 真实物理 KLK-7 端板接线（左右端板一致，Pin 1..36 对应 26 字母 + 0..9 十条直通再入线）
const KL7_END_PLATE = "QP0NFC3YOM9GR8UI7BH2VTW6XS4JLZ5DKEA1";

// 36 位自定义接线字母数字索引表（A..Z = 1..26，1..9 = 27..35，0 = 36）
const KL7_DEF_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890";

// 公开研究 / 仿真器通用 13 转子池（A–M，每轮 36 触点双射；原 NSA 物理线芯已销毁/去密化，非历史秘密接线）
const KL7_ROTORS = Object.freeze({
  A: Object.freeze(toZeroBased([29,27,14,8,35,4,28,11,5,13,20,3,25,33,18,15,7,12,34,16,17,1,9,30,24,23,2,32,10,19,6,26,36,22,31,21])),
  B: Object.freeze(toZeroBased([23,19,26,16,2,13,14,35,21,4,17,31,25,3,18,27,12,34,36,10,30,6,7,15,28,1,11,33,29,20,32,24,5,22,8,9])),
  C: Object.freeze(toZeroBased([19,26,28,36,6,25,31,18,27,10,5,1,32,9,11,33,23,17,29,12,13,2,16,15,35,8,24,22,30,3,34,14,7,20,21,4])),
  D: Object.freeze(toZeroBased([15,26,36,13,1,31,25,33,3,32,21,23,17,29,7,22,20,24,12,10,14,30,19,28,4,35,5,8,6,9,16,27,2,11,34,18])),
  E: Object.freeze(toZeroBased([13,4,2,16,17,30,21,5,33,7,29,8,9,36,35,23,34,25,20,22,28,15,1,19,24,27,10,11,6,12,32,26,14,3,18,31])),
  F: Object.freeze(toZeroBased([26,34,27,14,2,1,31,36,11,9,35,18,15,12,4,7,29,8,23,19,3,30,20,17,28,21,22,5,25,33,16,13,24,6,10,32])),
  G: Object.freeze(toZeroBased([20,19,9,32,36,2,6,33,12,28,4,10,3,24,29,16,22,18,30,17,7,34,15,23,31,25,27,1,21,26,8,5,13,35,11,14])),
  H: Object.freeze(toZeroBased([28,19,23,5,17,36,27,14,16,20,21,7,12,22,11,35,13,15,1,32,8,18,33,4,9,29,26,24,25,34,10,6,3,30,2,31])),
  I: Object.freeze(toZeroBased([25,6,35,12,21,22,19,32,20,23,30,18,1,16,31,11,24,13,33,7,36,9,34,2,10,8,26,29,15,17,4,28,14,3,27,5])),
  J: Object.freeze(toZeroBased([8,31,1,28,20,6,32,5,33,21,30,12,4,14,15,34,7,35,16,18,29,22,25,26,36,11,23,19,3,2,13,27,24,10,17,9])),
  K: Object.freeze(toZeroBased([15,13,36,23,6,21,32,18,31,20,1,24,10,35,19,28,7,8,26,12,29,22,25,30,5,9,2,27,16,4,17,3,34,14,11,33])),
  L: Object.freeze(toZeroBased([8,18,15,33,7,26,20,16,34,23,36,27,12,24,19,13,2,3,14,29,1,6,32,10,25,30,9,5,28,17,22,31,4,11,21,35])),
  M: Object.freeze(toZeroBased([36,6,29,28,24,26,21,22,20,35,15,19,23,30,1,8,12,7,13,27,31,32,9,33,10,16,14,18,34,2,3,17,25,11,4,5])),
});

// 公开研究 / 仿真器标准 11 个 36 位缺口环（0 = 凹口不触发开关，1 = 凸起激活开关）
const KL7_NOTCH_RINGS = Object.freeze({
  1:  "100010000100011010100011001100110001",
  2:  "001101010001011000100110010100010011",
  3:  "110000110100001000100001010101010010",
  4:  "101000100100011001010000111001110100",
  5:  "101001100010010001100101010110000110",
  6:  "000001110011000101000110110110010001",
  7:  "110010011001100001000101000110110100",
  8:  "001110010001010110011100101000011011",
  9:  "111010110000100110010100100110111000",
  10: "010000010110011101000100010011001110",
  11: "110010000110001011000100110000101000",
});

const KL7_DIGIT_TO_LET = {
  "1": "Q", "2": "W", "3": "E", "4": "R", "5": "T",
  "6": "Y", "7": "U", "8": "I", "9": "O", "0": "P",
};
const KL7_LET_TO_DIGIT = {
  Q: "1", W: "2", E: "3", R: "4", T: "5",
  Y: "6", U: "7", I: "8", O: "9", P: "0",
};

function parseKl7Pos36(tok, label) {
  const s = String(tok).trim().toUpperCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (n < 1 || n > 36) throw new Error(`${label} 数值须为 1..36，收到 "${tok}"`);
    return n - 1;
  }
  const idx = KL7_ALPHA_RING.indexOf(s);
  if (idx >= 0) return idx;
  throw new Error(`${label} 含非法位标 "${tok}"（须为 1..36 或 A..Z / B+..Z+）`);
}

function tokenizeKl7Labels(raw) {
  const s = String(raw == null ? "" : raw).trim().toUpperCase();
  if (!s) return [];
  const rawParts = s.split(/[\s,;]+/).filter(Boolean);
  const out = [];
  for (const part of rawParts) {
    if (part === "-" || /^\d+$/.test(part)) {
      out.push(part);
      continue;
    }
    // 支持分组连写，如 "XEG-BVEQ"、"AAA-AAAA"、"BHLDOBH"、"CM+EBE+YK"
    const subParts = part.split("-").filter(Boolean);
    for (const sub of subParts) {
      if (/^\d+$/.test(sub)) {
        out.push(sub);
        continue;
      }
      for (let i = 0; i < sub.length; i++) {
        const ch = sub[i];
        if (i + 1 < sub.length && sub[i + 1] === "+") {
          out.push(ch + "+");
          i++;
        } else {
          out.push(ch);
        }
      }
    }
  }
  return out;
}

function parseKl7CustomWirings(raw) {
  const rotorMap = { ...KL7_ROTORS };
  const notchMap = { ...KL7_NOTCH_RINGS };
  let endPlate = KL7_END_PLATE;

  const text = String(raw == null ? "" : raw).trim();
  if (!text) return { rotorMap, notchMap, endPlate };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) throw new Error(`KL-7 自定义接线行 "${line}" 缺少 "="`);
    const key = line.slice(0, eq).trim().toUpperCase();
    const val = line.slice(eq + 1).trim().toUpperCase();

    if (/^[A-M]$/.test(key)) {
      let perm;
      if (/[\s,;]+/.test(val)) {
        const nums = val.split(/[\s,;]+/).filter(Boolean).map(Number);
        if (nums.length !== 36 || nums.some((n) => !Number.isInteger(n) || n < 1 || n > 36) || new Set(nums).size !== 36) {
          throw new Error(`KL-7 自定义转子 ${key} 须为 1..36 的 36 位不重复排列`);
        }
        perm = toZeroBased(nums);
      } else {
        if (val.length !== 36 || new Set(val).size !== 36) {
          throw new Error(`KL-7 自定义转子 ${key} 须为 36 个不重复 A-Z0-9 字符`);
        }
        perm = [...val].map((ch) => {
          const idx = KL7_DEF_ALPHABET.indexOf(ch);
          if (idx < 0) throw new Error(`KL-7 自定义转子 ${key} 含非法字符 "${ch}"`);
          return idx;
        });
      }
      rotorMap[key] = perm;
    } else if (/^0?(1[01]|[1-9])$/.test(key)) {
      const id = Number(key);
      if (!/^[01]{36}$/.test(val)) {
        throw new Error(`KL-7 自定义缺口环 ${id} 须为 36 位 0/1 比特串`);
      }
      notchMap[id] = val;
    } else if (key === "P") {
      if (val.length !== 36 || new Set(val).size !== 36) {
        throw new Error("KL-7 自定义端板 P 须为包含 A-Z 与 0-9 的 36 位不重复排列");
      }
      for (const ch of val) {
        if (!/[A-Z0-9]/.test(ch)) throw new Error(`KL-7 自定义端板 P 含非法字符 "${ch}"`);
      }
      endPlate = val;
    } else {
      throw new Error(`KL-7 自定义接线键 "${key}" 非法（仅支持转子 A..M、缺口环 01..11 或端板 P）`);
    }
  }
  return { rotorMap, notchMap, endPlate };
}

function parseKl7Config(params = {}) {
  const { rotorMap, notchMap, endPlate } = parseKl7CustomWirings(params.customWirings);

  // 1. 8 个转子编号（A..M，不重复）
  const rawRotors = String(params.rotors == null || params.rotors === "" ? "E H F L I A G B" : params.rotors).trim().toUpperCase();
  const rotorNames = /[\s,;]+/.test(rawRotors) ? rawRotors.split(/[\s,;]+/).filter(Boolean) : [...rawRotors];
  if (rotorNames.length !== 8) throw new Error(`KL-7 需要 8 个转子（第 4 位静止），当前 ${rotorNames.length} 个`);
  const seenR = new Set();
  for (const r of rotorNames) {
    if (!rotorMap[r]) throw new Error(`KL-7 未知转子 "${r}"（支持 A..M）`);
    if (seenR.has(r)) throw new Error(`KL-7 转子 "${r}" 重复，8 个槽位转子不可重复`);
    seenR.add(r);
  }

  // 2. 8 个字母环设置（第 4 位为静止转子宽环偏置 WIDE RING SET）
  const rawAlpha = String(params.alphaRings == null || params.alphaRings === "" ? "4 28 4 16 9 32 8 11" : params.alphaRings).trim();
  const alphaToks = tokenizeKl7Labels(rawAlpha);
  if (alphaToks.length !== 8) throw new Error(`KL-7 字母环设置需要 8 个值（1..36 或 A..Z+），当前 ${alphaToks.length} 个`);
  const alphaSets = alphaToks.map((t, i) => parseKl7Pos36(t, `字母环第 ${i + 1} 位`));

  // 3. 7 个缺口环编号（1..11，不重复；兼容 8 位中第 4 位填 -/0/W）
  const rawNotch = String(params.notchRings == null || params.notchRings === "" ? "5 10 6 7 1 8 3" : params.notchRings).trim().toUpperCase();
  let notchToks = rawNotch.split(/[\s,;]+/).filter(Boolean);
  if (notchToks.length === 8 && /^(-|0|W|N\/A)$/i.test(notchToks[3])) {
    notchToks = [...notchToks.slice(0, 3), ...notchToks.slice(4)];
  }
  if (notchToks.length !== 7) throw new Error(`KL-7 缺口环编号需要 7 个值（对应 7 个活动转子，1..11），当前 ${notchToks.length} 个`);
  const seenN = new Set();
  const movingNotchRings = notchToks.map((t) => {
    const id = Number(t);
    if (!Number.isInteger(id) || !notchMap[id]) throw new Error(`KL-7 缺口环编号 "${t}" 非法（须为 1..11）`);
    if (seenN.has(id)) throw new Error(`KL-7 缺口环 ${id} 重复，7 个活动转子须选不同缺口环`);
    seenN.add(id);
    return notchMap[id];
  });
  const notchRings = [
    movingNotchRings[0], movingNotchRings[1], movingNotchRings[2], null,
    movingNotchRings[3], movingNotchRings[4], movingNotchRings[5], movingNotchRings[6],
  ];

  // 4. 7 个缺口环对齐位置（兼容 8 位中第 4 位填 -）
  const rawNotchSet = String(params.notchSets == null || params.notchSets === "" ? "C M+ E B E+ Y K" : params.notchSets).trim();
  let nsToks = tokenizeKl7Labels(rawNotchSet);
  if (nsToks.length === 8 && nsToks[3] === "-") {
    nsToks = [...nsToks.slice(0, 3), ...nsToks.slice(4)];
  }
  if (nsToks.length !== 7) throw new Error(`KL-7 缺口环对齐位置需要 7 个值（A..Z+ 或 1..36），当前 ${nsToks.length} 个`);
  const movingNs = nsToks.map((t, i) => parseKl7Pos36(t, `缺口环对齐第 ${i + 1} 位`));
  const notchSets = [
    movingNs[0], movingNs[1], movingNs[2], 0,
    movingNs[3], movingNs[4], movingNs[5], movingNs[6],
  ];

  // 5. 7 个活动转子初始窗口位置（兼容 8 位中第 4 位填 -）
  const rawStart = String(params.startPos == null || params.startPos === "" ? "A A A A A A A" : params.startPos).trim();
  let stToks = tokenizeKl7Labels(rawStart);
  if (stToks.length === 8 && stToks[3] === "-") {
    stToks = [...stToks.slice(0, 3), ...stToks.slice(4)];
  }
  if (stToks.length !== 7) throw new Error(`KL-7 初始窗口位置需要 7 个值（对应 7 个活动转子），当前 ${stToks.length} 个`);
  const movingPos = stToks.map((t, i) => parseKl7Pos36(t, `初始位置第 ${i + 1} 位`));
  const pos = [
    movingPos[0], movingPos[1], movingPos[2], 0,
    movingPos[3], movingPos[4], movingPos[5], movingPos[6],
  ];

  const cores = rotorNames.map((r) => rotorMap[r]);
  const invCores = cores.map(invertPerm);

  return { cores, invCores, alphaSets, notchRings, notchSets, pos, endPlate };
}

/**
 * KLA-7 真实步进逻辑（就地更新 pos[0..7]，槽位 3 永不步进）：
 * 感应开关位于窗口前方 10 位（窗口 A 时感应 H）。
 * 数学保证每步至少激活 2 个电磁铁（绝不死锁）。
 */
function kl7Step(pos, alphaSets, notchRings, notchSets) {
  const movingSlots = [0, 1, 2, 4, 5, 6, 7];
  const R = [0]; // 1-based R[1..7]
  for (const s of movingSlots) {
    const idx = mod(pos[s] + alphaSets[s] + notchSets[s] + 10, 36);
    R.push(notchRings[s][idx] === "1" ? 1 : 0);
  }
  const advance = [
    R[7] === 0 && (R[2] === 0 || R[3] === 0), // L1 -> 槽位 1
    R[5] === 0 || R[6] === 0,                // L2 -> 槽位 2
    R[2] === 1 || R[6] === 1,                // L3 -> 槽位 3
    false,                                   // 槽位 4：静止宽环转子
    R[2] === 0 || R[3] === 0,                // L4 -> 槽位 5
    R[1] === 0 || R[3] === 1,                // L5 -> 槽位 6
    R[1] === 1 || R[5] === 1,                // L6 -> 槽位 7
    R[4] === 0 && (R[2] === 0 || R[3] === 0),// L7 -> 槽位 8
  ];
  let count = 0;
  for (let i = 0; i < 8; i++) {
    if (advance[i]) {
      pos[i] = mod(pos[i] + 1, 36);
      count++;
    }
  }
  return count;
}

/**
 * 通过 8 个 36 触点转子与 10 条直通再入线执行单字符变换。
 * 返回 { char, passes }（passes ∈ 1..11，严格双射终止）。
 */
function kl7CryptLetterWithPasses(ch, cfg, decrypt) {
  let pin = cfg.endPlate.indexOf(ch);
  if (pin < 0) throw new Error(`KL-7 端板不含字母 "${ch}"`);
  for (let pass = 1; pass <= 11; pass++) {
    if (!decrypt) {
      for (let i = 0; i < 8; i++) {
        const shift = i === 3 ? cfg.alphaSets[3] : mod(cfg.pos[i] + cfg.alphaSets[i], 36);
        pin = mod(cfg.cores[i][mod(pin + shift, 36)] - shift, 36);
      }
    } else {
      for (let i = 7; i >= 0; i--) {
        const shift = i === 3 ? cfg.alphaSets[3] : mod(cfg.pos[i] + cfg.alphaSets[i], 36);
        pin = mod(cfg.invCores[i][mod(pin + shift, 36)] - shift, 36);
      }
    }
    const sym = cfg.endPlate[pin];
    if (sym >= "A" && sym <= "Z") return { char: sym, passes: pass };
    // 命中 0..9 再入触点：同号直通回送入口端板进行下一次穿透
  }
  throw new Error("KL-7 再入回路未在 11 遍内退出（请检查自定义转子或端板是否为合法双射）");
}

function kl7EncryptPassCount(ch, params = {}) {
  const cfg = parseKl7Config(params);
  kl7Step(cfg.pos, cfg.alphaSets, cfg.notchRings, cfg.notchSets);
  return kl7CryptLetterWithPasses(String(ch).toUpperCase(), cfg, false);
}

function kl7EncodeKeyboard(text) {
  const up = String(text == null ? "" : text).toUpperCase();
  let fig = false;
  let stream = "";
  for (const ch of up) {
    if (ch >= "0" && ch <= "9") {
      if (!fig) {
        stream += "J"; // FIG 移位寄宿于 J
        fig = true;
      }
      stream += KL7_DIGIT_TO_LET[ch];
    } else if (ch === " ") {
      if (fig) {
        stream += "V"; // 退出 FIG 回到 LET
        fig = false;
      }
      stream += "Z"; // SPACE 寄宿于 Z
    } else if (ch >= "A" && ch <= "Z") {
      if (fig) {
        stream += "V";
        fig = false;
      }
      if (ch === "Z") stream += "X";      // 明文 Z 替代为 X
      else if (ch === "J") stream += "Y"; // 明文 J 替代为 Y
      else stream += ch;
    }
    // 硬件键盘模式忽略标点与换行（与真实 KL-7 / 仿真器一致）
  }
  return stream;
}

function kl7DecodeKeyboard(rawLetters) {
  let fig = false;
  let out = "";
  for (const ch of rawLetters) {
    if (ch === "Z") {
      out += " ";
    } else if (ch === "J") {
      fig = true;
    } else if (ch === "V" && fig) {
      fig = false;
      out += " ";
    } else if (fig && KL7_LET_TO_DIGIT[ch]) {
      out += KL7_LET_TO_DIGIT[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

function formatGroup5(s) {
  const parts = [];
  for (let i = 0; i < s.length; i += 5) parts.push(s.slice(i, i + 5));
  return parts.join(" ");
}

function kl7Process(text, params = {}, decodeMode = false) {
  const cfg = parseKl7Config(params);
  const keyboard = String(params.keyboard || "raw").toLowerCase();
  if (keyboard !== "raw" && keyboard !== "kl7") {
    throw new Error(`未知 KL-7 键盘模式 "${params.keyboard}"（支持 raw / kl7）`);
  }
  const group5 = Boolean(params.group5);
  const input = String(text == null ? "" : text);

  if (keyboard === "kl7") {
    if (!decodeMode) {
      const stream = kl7EncodeKeyboard(input);
      let out = "";
      for (const ch of stream) {
        kl7Step(cfg.pos, cfg.alphaSets, cfg.notchRings, cfg.notchSets);
        out += kl7CryptLetterWithPasses(ch, cfg, false).char;
      }
      return group5 ? formatGroup5(out) : out;
    } else {
      const letters = input.toUpperCase().replace(/[^A-Z]/g, "");
      let raw = "";
      for (const ch of letters) {
        kl7Step(cfg.pos, cfg.alphaSets, cfg.notchRings, cfg.notchSets);
        raw += kl7CryptLetterWithPasses(ch, cfg, true).char;
      }
      return kl7DecodeKeyboard(raw);
    }
  }

  // raw 模式：纯 A–Z 100% 无损双射，非字母字符原样透传且不步进
  let out = "";
  let lettersOnly = "";
  for (const ch of input) {
    const up = ch.toUpperCase();
    if (up >= "A" && up <= "Z") {
      kl7Step(cfg.pos, cfg.alphaSets, cfg.notchRings, cfg.notchSets);
      const c = kl7CryptLetterWithPasses(up, cfg, decodeMode).char;
      out += c;
      lettersOnly += c;
    } else if (!group5 || decodeMode) {
      out += ch;
    }
  }
  return !decodeMode && group5 ? formatGroup5(lettersOnly) : out;
}

// ============================================================
// 注册表项（严格符合 metadataVersion: 1 声明规范）
// ============================================================

register({
  id: "fialka",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "Fialka M-125 紫罗兰密码机",
  desc: "苏联冷战 Фиалка М-125 十转子密码机：30 触点西里尔/拉丁双模、交替反向阻挡销步进、魔术电路三点循环允许自加密（非自反），内置 3K/68/6K/5K 实机转子与打孔卡插线板",
  params: [
    {
      key: "series",
      label: "转子系列（历史实机测绘）",
      type: "select",
      default: "3K",
      options: [
        { value: "3K", label: "3K（波兰 M-125-3MR2）" },
        { value: "68", label: "68（苏联本土 M-125-3）" },
        { value: "6K", label: "6K（捷克斯洛伐克 M-125-3MR3）" },
        { value: "5K", label: "5K（匈牙利）" },
      ],
    },
    {
      key: "charset",
      label: "字符集模式",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动检测（西里尔 / 拉丁 A-Z+1234）" },
        { value: "cyrillic", label: "俄文西里尔 30 字母（АБВГ...Й）" },
        { value: "latin", label: "拉丁 30 符号映射（A-Z + 1234）" },
        { value: "latin_cz", label: "华约拉丁键盘（M-125-3MR2: A-Z + 2578）" },
      ],
    },
    {
      key: "rotorOrder",
      label: "10 转子顺序（左→右，1..10 或 А..К）",
      type: "text",
      default: "1 2 3 4 5 6 7 8 9 10",
      placeholder: "1 2 3 4 5 6 7 8 9 10",
    },
    {
      key: "startPos",
      label: "初始窗口位（10 字符或 10 数字）",
      type: "text",
      default: "АААААААААА",
      placeholder: "АААААААААА 或 AAAAAAAAAA",
    },
    {
      key: "ringSettings",
      label: "PROTON-2 外环设置（10 位）",
      type: "text",
      default: "АААААААААА",
      placeholder: "默认全 А（基准固定位）",
    },
    {
      key: "coreSettings",
      label: "PROTON-2 线芯覆写（可选，10 项 core:side:off）",
      type: "text",
      default: "",
      placeholder: "留空用基准线芯；例 1:1:1 2:2:15 ...",
    },
    {
      key: "card",
      label: "打孔卡插线板（可选，30 触点全排列）",
      type: "text",
      default: "",
      placeholder: "留空=金属测试三角（恒等置换）",
    },
    {
      key: "strict",
      label: "严格字符集校验（拒绝表外字符）",
      type: "bool",
      default: false,
    },
  ],
  encode: (text, p) => fialkaProcess(text, p || {}, false),
  decode: (text, p) => fialkaProcess(text, p || {}, true),
});

register({
  id: "kl7",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "TSEC/KL-7 (ADONIS / POLLUX / K7-L)",
  desc: "美国/北约冷战八转子机电密码机（别名 K7-L）：第 4 轮静止 + 7 轮 11 缺口环不规则步进 + 36 触点十线再入双射（公开研究/仿真器标准线芯，支持自定义接线）",
  params: [
    {
      key: "rotors",
      label: "8 转子序列（A–M，第 4 位静止）",
      type: "text",
      default: "E H F L I A G B",
      placeholder: "E H F L I A G B",
    },
    {
      key: "alphaRings",
      label: "字母环/宽环设置（8 位，1..36 或 A..Z+）",
      type: "text",
      default: "4 28 4 16 9 32 8 11",
      placeholder: "4 28 4 16 9 32 8 11",
    },
    {
      key: "notchRings",
      label: "7 活动转子缺口环（1..11）",
      type: "text",
      default: "5 10 6 7 1 8 3",
      placeholder: "5 10 6 7 1 8 3",
    },
    {
      key: "notchSets",
      label: "7 缺口环对齐位（A..Z+ 或 1..36）",
      type: "text",
      default: "C M+ E B E+ Y K",
      placeholder: "C M+ E B E+ Y K",
    },
    {
      key: "startPos",
      label: "7 活动转子初始窗口位",
      type: "text",
      default: "A A A A A A A",
      placeholder: "A A A A A A A 或 B H L D O B H",
    },
    {
      key: "keyboard",
      label: "键盘模式",
      type: "select",
      default: "raw",
      options: [
        { value: "raw", label: "纯 26 字母无损双射（A–Z 全保留）" },
        { value: "kl7", label: "原机键盘寄宿（Z→X / 空格→Z / J→Y / FIG→J / V→LET）" },
      ],
    },
    {
      key: "group5",
      label: "密文按 5 字母电报分组",
      type: "bool",
      default: false,
    },
    {
      key: "customWirings",
      label: "自定义转子/缺口环/端板（可选，每行 KEY=VALUE）",
      type: "text",
      default: "",
      placeholder: "例 A=JCX8OW5Q... 或 01=100010... 或 P=QP0NFC...",
    },
  ],
  encode: (text, p) => kl7Process(text, p || {}, false),
  decode: (text, p) => kl7Process(text, p || {}, true),
});

export {
  fialkaProcess,
  fialkaStep,
  FIALKA_CYRILLIC,
  FIALKA_LATIN,
  FIALKA_LATIN_CZ,
  FIALKA_SERIES,
  FIALKA_KEYBOARD_WIRING,
  FIALKA_ENTRY_DISC,
  FIALKA_REFLECTOR_CODING,
  FIALKA_REFLECTOR_DECODING,
  kl7Process,
  kl7Step,
  kl7EncryptPassCount,
  KL7_ALPHA_RING,
  KL7_END_PLATE,
  KL7_ROTORS,
  KL7_NOTCH_RINGS,
};
