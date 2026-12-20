// modalLifecycle.js — 弹层生命周期统一实现（Tab 环回 / Esc 关闭 / 遮罩关闭 / 背景惰性 / 关闭后焦点归还）。
//
// 现状：全站 8 个模态弹层各自手写关闭逻辑，焦点圈定只有 1 处具备、焦点归还只有 3 处具备，
// 遮罩关闭事件类型分裂为 mousedown 与 click 两种。本模块把上述行为收敛到唯一实现，
// 各弹层打开后调用一次 attachModalLifecycle(root, opts) 即可，不再各自维护监听器。
//
// 设计约束：
// 1. 只做「生命周期编排」，不改各弹层已有的 DOM 结构与视觉；
// 2. 幂等：release() 可重复调用；弹层节点被外部摘除时由 MutationObserver 兜底释放；
// 3. 释放顺序：先撤监听 → 再撤 inert → 最后归还焦点，保证归还目标此刻已可聚焦；
// 4. 无外部依赖，零网络请求。

import { enterSurface, exitSurface, holdSurface, placeSurface, finishSurface, motionAllowed } from './expressiveMotion.js';
import { bindSwipeDismiss } from './swipeDismiss.js';

// 可聚焦元素选择器（不含 disabled / tabindex=-1 / 隐藏类型）。
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "audio[controls]",
  "video[controls]",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** 收集容器内当前可聚焦且可见的元素（DOM 顺序）。 */
function focusableIn(container) {
  const out = [];
  for (const node of container.querySelectorAll(FOCUSABLE_SELECTOR)) {
    if (node.hasAttribute("inert") || node.closest("[inert]")) continue;
    if (node.getAttribute("aria-hidden") === "true") continue;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    out.push(node);
  }
  return out;
}

// 当前存活的弹层根节点栈（后进先出）。键盘事件必须挂在 document 上才可靠：
// 当焦点落在弹层之外的 body（用户点了弹层内不可聚焦的区域）时，事件传播路径不含弹层根节点，
// 挂在 root 上的监听器收不到 Esc/Tab。因此统一挂 document 捕获阶段，并用本栈保证
// 「只有最上层弹层响应」，避免叠加弹层时多个实例同时抢键。
const STACK = [];
const ACTIVE = new Map(); // root → { close, release }，供路由切换统一收尾
const DIALOGS = new WeakMap();
const MODAL_MOTION = new WeakMap();
const CLOSING = new WeakSet();
const INERT_OWNERS = new WeakMap();

/** Paired scrim/panel exit. Dispose resources and restore focus after both finish. */
export function closeModalSurface(root, complete = () => root.remove()) {
  if (CLOSING.has(root)) return;
  CLOSING.add(root);
  const dialog = DIALOGS.get(root) || root;
  const cfg = MODAL_MOTION.get(root) || {};
  cfg.swipe?.cancel(false);
  let remaining = dialog === root ? 1 : 2;
  const finish = () => { if (--remaining === 0) { ACTIVE.get(root)?.release(); complete(); } };
  exitSurface(root, finish, 0, { duration: cfg.isDrawer ? 185 : 170 });
  if (dialog !== root) {
    if (cfg.isDrawer) {
      const rtl = getComputedStyle(dialog).direction === 'rtl';
      exitSurface(dialog, finish, rtl ? -28 : 28, { duration: cfg.exitDuration ?? 195, scale: 1, axis: 'x' });
    } else {
      exitSurface(dialog, finish, cfg.releaseVelocity == null ? (cfg.exitY ?? 8) : cfg.swipeTravel,
        { duration: cfg.exitDuration ?? 175, scale: cfg.exitScale ?? 0.968, velocity: cfg.releaseVelocity == null ? undefined : { y: cfg.releaseVelocity } });
    }
  }
}
function isTopmost(root) {
  return STACK.length > 0 && STACK[STACK.length - 1] === root;
}

/**
 * 关闭当前所有活动弹层（路由切换/工作区重渲染前调用）。
 * 优先走各弹层自己的 onClose（保证动画、objectURL 等收尾），随后幂等 release。
 */
export function releaseAllModals() {
  const entries = [...ACTIVE.values()].reverse();
  for (const entry of entries) {
    try { entry.close(); } catch { /* 单个弹层关闭失败不阻塞其余 */ }
    try { entry.release(); } catch { /* release 幂等 */ }
  }
}

function focusNode(node) {
  if (!node || typeof node.focus !== "function") return false;
  try {
    node.focus({ preventScroll: true });
    return true;
  } catch {
    try { node.focus(); return true; } catch { return false; }
  }
}

/**
 * 把已挂载进 DOM 的弹层纳入统一生命周期。
 *
 * @param {HTMLElement} root 弹层根节点（遮罩层；必须是 document.body 的直系子孙）。
 * @param {object}   [opts]
 * @param {HTMLElement|null} [opts.dialog]        对话框容器；默认 root 内首个 role=dialog|alertdialog，否则 root 自身。
 * @param {(() => void)|null} [opts.onClose]      关闭动作（Esc / 遮罩触发时调用）。通常传组件自身关闭函数；
 *                                                省略则直接 release()（仅撤监听与 inert，不摘节点）。
 * @param {HTMLElement|string|null} [opts.initialFocus] 打开后焦点落点；字符串按选择器在 dialog 内查找。
 *                                                默认 dialog 内首个可聚焦元素，没有则把 dialog 变可聚焦并聚焦它。
 * @param {HTMLElement|null} [opts.restoreFocusTo] 关闭后返还焦点的元素；默认 attach 时的 document.activeElement。
 * @param {boolean} [opts.restoreFocus=true]      false 表示不归还焦点。
 * @param {boolean} [opts.trapFocus=true]         是否做 Tab 首尾环回。
 * @param {boolean} [opts.closeOnEscape=true]     是否处理 Esc。
 * @param {"guarded"|"always"|"none"} [opts.closeOnBackdrop="guarded"]
 *        guarded —— 仅点在遮罩本身（e.target === root）时关闭（默认，站内多数弹层口径）；
   *        always  —— 完成点击后关闭（图片灯箱这类「点图即关」的设计）；
 *        none    —— 不处理遮罩点击。
 * @param {boolean} [opts.inertBackground=true]   是否把弹层之外的 body 直系子节点置 inert。
 * @param {boolean} [opts.releaseOnDisconnect=true] 节点被摘除时自动 release。
 * @returns {{ release: () => void, focusFirst: () => void, readonly root: HTMLElement }}
 */
export function attachModalLifecycle(root, opts = {}) {
  const o = {
    dialog: null,
    onClose: null,
    initialFocus: null,
    restoreFocusTo: null,
    restoreFocus: true,
    trapFocus: true,
    closeOnEscape: true,
    closeOnBackdrop: "guarded",
    inertBackground: true,
    releaseOnDisconnect: true,
    ...opts,
  };
  if (!root || root.nodeType !== 1) {
    return { release() {}, focusFirst() {}, root: null };
  }

  const doc = root.ownerDocument || document;
  const dialog = o.dialog || root.querySelector("[role='dialog'],[role='alertdialog']") || root;
  const panel = o.motionTarget || dialog;
  const isDrawer = o.drawer === true || (dialog !== root && dialog.matches?.(".ctd-drawer, [data-modal-drawer]"));
  const anchor = o.restoreFocusTo || doc.activeElement;
  DIALOGS.set(root, panel);
  const cfg = {
    isDrawer,
    exitY: o.exitY,
    exitScale: o.exitScale,
    exitDuration: o.exitDuration,
  };
  MODAL_MOTION.set(root, cfg);
  enterSurface(root, 0, { duration: o.backdropDuration ?? (isDrawer ? 220 : 210) });
  if (panel !== root) {
    if (isDrawer) {
      const rtl = getComputedStyle(dialog).direction === "rtl";
      enterSurface(panel, rtl ? -36 : 36, { duration: o.enterDuration ?? 285, scale: 1, axis: "x" });
    } else {
      enterSurface(panel, o.enterY ?? 10, { duration: o.enterDuration ?? 245, scale: o.scale ?? (anchor === doc.body ? 0.96 : undefined),
        anchor: anchor === doc.body || root.contains(anchor) ? null : anchor });
    }
  }
  const restoreTarget = o.restoreFocus
    ? (o.restoreFocusTo || doc.activeElement || null)
    : null;

  let released = false;
  let observer = null;
  const inerted = [];
  // Mobile keyboards can shrink only the visual viewport (not CSS dvh).
  // Expanded text editors must keep their Save/Cancel row above that keyboard.
  const viewport = doc.defaultView.visualViewport;
  const fitEditor = () => {
    if (!viewport || !root.matches('.exp-overlay') || !dialog.matches('.exp-editor-dialog')) return;
    const fit = doc.defaultView.matchMedia('(pointer: coarse)').matches && viewport.scale === 1;
    for (const [name, value] of Object.entries({ top: viewport.offsetTop, left: viewport.offsetLeft,
      width: viewport.width, height: viewport.height })) {
      root.style[name] = fit ? `${value}px` : '';
    }
    root.style.bottom = fit ? 'auto' : '';
    root.style.right = fit ? 'auto' : '';
    dialog.style.maxHeight = fit ? '100%' : '';
    dialog.style.height = fit && !dialog.classList.contains('exp-editor-compact') && viewport.width <= 860 ? '100%' : '';
  };
  const fitsEditor = !!viewport && root.matches('.exp-overlay') && dialog.matches('.exp-editor-dialog');
  if (fitsEditor) {
    fitEditor();
    viewport.addEventListener('resize', fitEditor);
    viewport.addEventListener('scroll', fitEditor);
  }

  // ---- 背景惰性：弹层之外的 body 直系子节点统一置 inert ----
  if (o.inertBackground && doc.body) {
    for (const child of Array.from(doc.body.children)) {
      if (child === root || child.contains(root)) continue;
      const ownership = INERT_OWNERS.get(child) || { count: 0, original: child.hasAttribute('inert') };
      ownership.count++;
      INERT_OWNERS.set(child, ownership);
      child.setAttribute("inert", "");
      inerted.push(child);
    }
  }

  // ---- 初始焦点 ----
  function resolveInitialFocus() {
    if (typeof o.initialFocus === "string") {
      const hit = dialog.querySelector(o.initialFocus);
      if (hit) return hit;
    } else if (o.initialFocus && o.initialFocus.nodeType === 1) {
      return o.initialFocus;
    }
    const list = focusableIn(dialog);
    if (list.length) return list[0];
    if (!dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
    return dialog;
  }
  function focusFirst() {
    focusNode(resolveInitialFocus());
  }

  // ---- Tab 环回 / Esc（document 捕获阶段，仅最上层弹层响应）----
  function onKeydown(e) {
    if (released || !isTopmost(root)) return;
    if (e.key === "Escape") {
      if (!o.closeOnEscape) return;
      e.preventDefault();
      e.stopPropagation();
      requestClose();
      return;
    }
    if (e.key !== "Tab" || !o.trapFocus) return;
    const list = focusableIn(dialog);
    if (!list.length) {
      e.preventDefault();
      focusFirst();
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const active = doc.activeElement;
    // 焦点不在对话框内（含落在 body、或落在弹层内非对话框区域）：先把焦点拉进圈定范围。
    if (!dialog.contains(active)) {
      e.preventDefault();
      focusNode(e.shiftKey ? last : first);
      return;
    }
    if (e.shiftKey && active === first) {
      e.preventDefault();
      focusNode(last);
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      focusNode(first);
    }
  }
  doc.addEventListener("keydown", onKeydown, true);
  STACK.push(root);
  ACTIVE.set(root, { close: requestClose, release });

  // Only non-editing handles and static previews claim a vertical gesture. A
  // scroll area, range input, editor or pannable preview keeps native handling.
  const swipeZone = !isDrawer && panel !== root && o.closeOnEscape &&
    (o.swipeZone || dialog.querySelector('.exp-head, .ci-modal-head, [data-modal-swipe]'));
  if (swipeZone) {
    swipeZone.setAttribute('data-swipe-dismiss', '');
    cfg.swipe = bindSwipeDismiss(swipeZone, {
      axis: 'y', direction: () => 1,
      allowed: () => isTopmost(root) && !CLOSING.has(root) && motionAllowed() && innerWidth <= 860,
      threshold: () => Math.min(96, Math.max(55, panel.offsetHeight * 0.22)),
      hold() {
        cfg.swipeTravel = Math.min(300, Math.max(120, panel.offsetHeight * .55));
        holdSurface(root, { geometry: false });
        return Math.max(0, holdSurface(panel).y);
      },
      move(y) {
        const offset = Math.min(y, cfg.swipeTravel);
        const progress = offset / cfg.swipeTravel;
        placeSurface(panel, { y: offset });
        placeSurface(root, { opacity: 1 - .55 * progress }, { geometry: false });
      },
      release(dismiss, velocity) {
        if (dismiss) { cfg.releaseVelocity = velocity; requestClose(); }
        if (!released && !CLOSING.has(root) && root.isConnected) {
          cfg.releaseVelocity = undefined;
          enterSurface(panel, 8, { duration: 205, velocity: { y: velocity } });
          enterSurface(root, 0);
        }
      },
    });
    cfg.motionObserver = new MutationObserver(() => { if (!motionAllowed()) cfg.swipe.cancel(); });
    cfg.motionObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ['class'] });
    cfg.cancelSwipe = () => cfg.swipe.cancel();
    doc.addEventListener('visibilitychange', cfg.cancelSwipe);
    doc.defaultView.addEventListener('resize', cfg.cancelSwipe);
  }

  // ---- 遮罩关闭（统一为 mousedown，与站内多数弹层及「按下即响应」口径一致）----
  function onBackdrop(e) {
    if (o.closeOnBackdrop === "guarded") {
      if (e.target === root) requestClose();
    } else {
      requestClose();
    }
  }
  const backdropEvent = o.closeOnBackdrop === 'always' ? 'click' : 'mousedown';
  if (o.closeOnBackdrop !== "none") root.addEventListener(backdropEvent, onBackdrop);

  function requestClose() {
    if (typeof o.onClose === "function") o.onClose();
    else release();
  }

  /** 释放本弹层的生命周期占用：撤监听、撤 inert、归还焦点、断观察器。幂等。 */
  function release() {
    if (released) return;
    released = true;
    const returnFocus = isTopmost(root);
    doc.removeEventListener("keydown", onKeydown, true);
    const at = STACK.lastIndexOf(root);
    if (at > -1) STACK.splice(at, 1);
    ACTIVE.delete(root);
    if (fitsEditor) {
      viewport.removeEventListener('resize', fitEditor);
      viewport.removeEventListener('scroll', fitEditor);
    }
    if (o.closeOnBackdrop !== "none") root.removeEventListener(backdropEvent, onBackdrop);
    cfg.swipe?.dispose(); cfg.motionObserver?.disconnect();
    if (cfg.cancelSwipe) {
      doc.removeEventListener('visibilitychange', cfg.cancelSwipe);
      doc.defaultView.removeEventListener('resize', cfg.cancelSwipe);
    }
    swipeZone?.removeAttribute?.('data-swipe-dismiss');
    if (!root.isConnected) { finishSurface(root); if (panel !== root) finishSurface(panel); }
    for (const el of inerted) {
      const ownership = INERT_OWNERS.get(el);
      if (ownership && --ownership.count === 0) {
        if (!ownership.original) el.removeAttribute('inert');
        INERT_OWNERS.delete(el);
      }
    }
    inerted.length = 0;
    if (observer) { observer.disconnect(); observer = null; }
    if (returnFocus && restoreTarget?.isConnected && !restoreTarget.closest('[inert]')) focusNode(restoreTarget);
  }

  // ---- 兜底：节点被摘除（组件自身 setTimeout 移除、路由切换等）时自动释放 ----
  if (o.releaseOnDisconnect && typeof MutationObserver === "function" && doc.body) {
    observer = new MutationObserver(() => {
      if (!root.isConnected) release();
    });
    observer.observe(doc.body, { childList: true, subtree: true });
  }

  focusFirst();

  return { release, focusFirst, root };
}
