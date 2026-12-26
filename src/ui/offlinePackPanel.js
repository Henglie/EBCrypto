// offlinePackPanel.js — 离线包管理面板（由扩展面板 pluginPanel 接线）。
//
// 约束：
//   - 不 import main.js，不读全局 state，不直接调用 Service Worker / Cache API；
//   - 只依赖入参 ctx = { state, onInstall, onRemove, t, offline }；
//   - 装包失败 / 部分安装 / 配额不足一律显式展示原因，不做静默降级。
//
// 返回的根节点附带 refresh(nextState)：上层持久化状态变化后调用即可重绘。
// 安装成功与否由上层落盘后通过 refresh 回灌，本面板不自行改写状态。

import { packPlan, offlineReadiness } from "../engine/domains/platform.js";
import { animateFeedback, setDisclosure } from './expressiveMotion.js';

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / 1048576).toFixed(2)} MiB`;
}

const STATE_LABEL = {
  installed: "已安装",
  partial: "部分安装",
  missing: "未安装",
};

/**
 * @param {{ state?: object, onInstall?: (id: string) => any, onRemove?: (id: string) => any,
 *           t?: (key: string, ...args: any[]) => string, offline?: boolean,
 *           onBusyChange?: (busy: boolean) => void }} ctx
 * @returns {HTMLElement}
 */
export function offlinePackPanel(ctx = {}) {
  const tr = (key, fallback) => {
    if (typeof ctx.t !== "function") return fallback;
    try {
      const text = ctx.t(key);
      return typeof text === "string" && text && text !== key ? text : fallback;
    } catch {
      // 翻译函数自身异常不应让面板白屏，退回内置中文文案。
      return fallback;
    }
  };

  const root = el("section", {
    class: "offline-pack-panel",
    "data-role": "offline-pack-panel",
    "aria-label": tr("ui.offlinePack.title", "离线包管理"),
  });

  let state = ctx.state || { installed: {}, errors: {} };
  let pending = null;
  let externalBusy = false;
  let actionError = null;
  let outcome = null;
  const progress = new Map();  // packId -> { text, ratio }
  const progressNodes = new Map();
  const views = new Map();
  const summary = el('p', { class: 'offline-pack-summary' });
  const list = el('ul', { class: 'offline-pack-list' });
  const notice = el('div', { class: 'offline-pack-notice', 'data-role': 'offline-pack-notice' });
  const stateErrorNode = el('p', { class: 'offline-pack-error', role: 'alert', hidden: true });
  const readinessNode = el('p');
  notice.append(stateErrorNode);
  if (ctx.offline === true) notice.append(el('p', { class: 'offline-pack-offline-hint', text: tr('ui.offlinePack.offlineNow', '当前处于离线状态，以下能力取决于已安装的离线包。') }));
  notice.append(readinessNode);
  root.append(el('header', { class: 'offline-pack-header' },
    el('h3', { class: 'offline-pack-title', text: tr('ui.offlinePack.title', '离线包管理') }), summary), list, notice);

  function setText(node, text, feedback = false) {
    if (node.textContent === text) return;
    node.textContent = text;
    if (feedback && text) animateFeedback(node);
  }

  function show(node, visible) {
    if (node.dataset.expanded === String(visible)) return;
    node.dataset.expanded = String(visible);
    if (root.isConnected) setDisclosure(node, visible);
    else node.hidden = !visible;
  }

  function collectError(packId) {
    if (actionError && actionError.packId === packId) return actionError;
    const err = state && state.errors && state.errors[packId];
    return err && err.reason ? { reason: err.reason } : null;
  }

  async function run(action, id) {
    if (pending !== null || externalBusy) return;
    const fn = action === "install" ? ctx.onInstall : ctx.onRemove;
    if (typeof fn !== "function") {
      actionError = { packId: id, action, reason: tr('ui.offlinePack.noHandler', '未提供处理函数，操作未执行。') };
      render();
      return;
    }
    pending = { id, action };
    const trigger = views.get(id)?.[action];
    const restoreFocus = trigger === document.activeElement;
    actionError = null;
    outcome = null;
    progress.delete(id);
    render();
    ctx.onBusyChange?.(true);
    try {
      await fn(id);
      outcome = { id, action };
    } catch (e) {
      actionError = {
        packId: id,
        action,
        reason: (e && e.message) ? e.message : String(e),
      };
    } finally {
      pending = null;
      progress.delete(id);
      render();
      ctx.onBusyChange?.(false);
      if (restoreFocus && root.isConnected && document.activeElement === document.body) {
        const view = views.get(id);
        const target = !trigger.disabled ? trigger : [view.install, view.remove].find(button => !button.disabled);
        target?.focus({ preventScroll: true });
      }
    }
  }

  function createPack(pack) {
    const meter = el('div', { class: 'offline-pack-progress', role: 'progressbar', hidden: true,
      'aria-label': tr(`ui.offlinePack.pack.${pack.id}.name`, pack.name || pack.id),
      'aria-valuemin': '0', 'aria-valuemax': '100' });
    progressNodes.set(pack.id, meter);
    // Degradation lives inside the pack card: one clamped reason line plus a
    // collapsed impact detail, so a long OCR fallback no longer stretches a
    // separate list (or the card) for every other pack.
    const reason = el('p', { class: 'offline-pack-degrade-reason' });
    const reasonFull = el('p', { class: 'offline-pack-degrade-fallback-full' });
    const fallback = el('p', { class: 'offline-pack-degrade-fallback-full' });
    const details = el('details', { class: 'offline-pack-degrade-detail' },
      el('summary', { class: 'offline-pack-degrade-toggle', text: tr('ui.offlinePack.impact', '影响说明') }), reasonFull, fallback);
    const degradeBlock = el('div', { class: 'offline-pack-degrade', 'data-degraded-pack': pack.id, hidden: true }, reason, details);
    const badge = el('span', { class: 'offline-pack-state' });
    const meta = el('div', { class: 'offline-pack-meta' });
    const install = el('button', { type: 'button', class: 'offline-pack-install', 'data-action': 'install', onclick: () => run('install', pack.id) });
    const remove = el('button', { type: 'button', class: 'offline-pack-remove', 'data-action': 'remove', onclick: () => run('remove', pack.id), text: tr('ui.offlinePack.remove', '移除') });
    const status = el('p', { class: 'offline-pack-action-status', role: 'status', 'aria-atomic': 'true' });
    const errorText = el('p', { class: 'offline-pack-error', role: 'alert' });
    const error = el('div', { hidden: true }, errorText);
    const card = el("li", { class: "offline-pack-item", "data-pack-id": pack.id },
      el("div", { class: "offline-pack-head" },
        el("strong", { class: "offline-pack-name", text: tr(`ui.offlinePack.pack.${pack.id}.name`, pack.name || pack.id) }),
        el("span", { class: "offline-pack-size", text: formatBytes(pack.bytes) }),
        badge,
      ),
      meta, degradeBlock, el('div', { class: 'offline-pack-actions' }, install, remove), status, meter, error,
    );
    const view = { card, badge, meta, degradeBlock, details, reason, reasonFull, fallback, install, remove, status, error, errorText };
    views.set(pack.id, view);
    list.append(card);
    return view;
  }

  function render() {
    const plan = packPlan(state);
    const readiness = offlineReadiness(state);
    const installedBytes = plan.packs.reduce((n, p) => n + p.installedBytes, 0);
    const degraded = new Map(readiness.degradations.map((item) => [item.packId, item]));

    const stateError = state && state.errors && state.errors._state;
    stateErrorNode.hidden = !stateError?.reason;
    if (stateError?.reason) setText(stateErrorNode, `${tr('ui.offlinePack.operationFailed', '操作失败')}：${stateError.reason}`);
    readinessNode.className = readiness.ready ? 'offline-pack-ready' : 'offline-pack-offline-hint';
    setText(readinessNode, readiness.ready ? tr('ui.offlinePack.allReady', '离线包齐全：断网后上述功能均可用。')
      : tr('ui.offlinePack.degradedInCards', '有 {n} 个离线包未就绪，影响说明见对应卡片。').replace('{n}', String(readiness.degradations.length)));
    setText(summary, `${tr('ui.offlinePack.installedVolume', '已装')} ${formatBytes(installedBytes)} / ${tr('ui.offlinePack.totalVolume', '总计')} ${formatBytes(plan.totalBytes)}`);
    for (const pack of plan.packs) {
      const view = views.get(pack.id) || createPack(pack);
      const busy = pending?.id === pack.id;
      const degrade = degraded.get(pack.id);
      const error = collectError(pack.id);
      view.card.dataset.state = pack.state;
      view.card.setAttribute('aria-busy', String(busy));
      view.badge.className = `offline-pack-state is-${pack.state}`;
      setText(view.badge, tr(`ui.offlinePack.state.${pack.state}`, STATE_LABEL[pack.state]), true);
      setText(view.meta, tr('ui.offlinePack.entries', '{n} 项').replace('{n}', String(pack.entries.length))
        + (pack.state === 'partial' ? tr('ui.offlinePack.missingEntries', '，缺 {n} 项（{size}）').replace('{n}', String(pack.missingCount)).replace('{size}', formatBytes(pack.missingBytes)) : '')
        + (pack.state === 'installed' ? tr('ui.offlinePack.installedBytes', '，已装 {size}').replace('{size}', formatBytes(pack.installedBytes)) : ''));
      setText(view.install, pack.state === 'partial' ? tr('ui.offlinePack.continue', '继续安装') : tr('ui.offlinePack.install', '安装'));
      view.install.disabled = pack.state === 'installed' || pending !== null || externalBusy;
      view.remove.disabled = pack.state === 'missing' || pending !== null || externalBusy;
      for (const action of ['install', 'remove']) view[action].setAttribute('aria-busy', String(busy && pending.action === action));
      let status = '';
      if (busy) status = pending.action === 'remove' ? tr('ui.offlinePack.removing', '移除中…') : tr('ui.offlinePack.installing', '安装中…');
      else if (outcome?.id === pack.id && !error) {
        if (outcome.action === 'install' && pack.state === 'installed') status = tr('ui.offlinePack.installedDone', '安装完成');
        if (outcome.action === 'remove' && pack.state === 'missing') status = tr('ui.offlinePack.removedDone', '移除完成');
      }
      setText(view.status, status, true);
      if (degrade) {
        const parts = [];
        if (pack.state === 'partial') {
          parts.push(tr('ui.offlinePack.reasonPartial', '部分安装：已装 {0}/{1} 项，缺 {2} 项（{3}）')
            .replace('{0}', String(pack.installedCount))
            .replace('{1}', String(pack.entries.length))
            .replace('{2}', String(pack.missingCount))
            .replace('{3}', formatBytes(pack.missingBytes)));
        } else {
          parts.push(tr('ui.offlinePack.reasonMissing', '未安装：{0} 项 / {1}')
            .replace('{0}', String(pack.entries.length))
            .replace('{1}', formatBytes(pack.bytes)));
        }
        const errInfo = state && state.errors && state.errors[pack.id];
        if (errInfo && errInfo.reason) {
          parts.push(tr('ui.offlinePack.reasonLastError', '上次安装失败：{0}').replace('{0}', String(errInfo.reason)));
        }
        const reason = tr(`ui.offlinePack.pack.${pack.id}.missing`, parts.join('；'));
        const fallback = tr(`ui.offlinePack.degrade.${pack.id}.fallback`, tr(`ui.offlinePack.pack.${pack.id}.fallback`, degrade.fallback));
        setText(view.reason, reason); view.reason.title = reason;
        setText(view.reasonFull, reason); setText(view.fallback, fallback);
      }
      if (!degrade && view.degradeBlock.contains(document.activeElement)) {
        const target = !view.install.disabled ? view.install : !view.remove.disabled ? view.remove : null;
        target?.focus({ preventScroll: true });
      }
      show(view.degradeBlock, !!degrade);
      if (error) {
        const prefix = error.action === 'remove' ? tr('ui.offlinePack.removeFailed', '移除失败')
          : error.action === 'install' ? tr('ui.offlinePack.failed', '安装失败') : tr('ui.offlinePack.operationFailed', '操作失败');
        setText(view.errorText, `${prefix}：${error.reason}`);
      }
      show(view.error, !!error);
      updateProgress(pack.id);
    }
  }

  function updateProgress(packId) {
    const node = progressNodes.get(packId), job = progress.get(packId);
    if (!node) return;
    if (job) {
      setText(node, job.text);
      node.setAttribute('aria-valuenow', String(Math.round(job.ratio * 100)));
      node.setAttribute('aria-valuetext', job.text);
      node.style.setProperty('--pack-progress', String(job.ratio));
    }
    show(node, !!job);
  }

  root.setProgress = (packId, text, ratio) => {
    if (!packId) return;
    if (text == null) progress.delete(packId);
    else progress.set(packId, { text: String(text), ratio: Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0 });
    updateProgress(packId);
  };

  root.refresh = (nextState) => {
    state = nextState || { installed: {}, errors: {} };
    actionError = null;
    render();
  };
  Object.defineProperty(root, 'busy', { get: () => pending !== null || externalBusy });
  root.setBusy = value => { if (externalBusy === !!value) return; externalBusy = !!value; render(); };

  render();
  return root;
}
