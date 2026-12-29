/*
 * src/ui-minimal/views/gmView.js — GM Compliance (#/gm), Algorithm Audit (#/audit), GM Evaluation (#/gmeval).
 */
import { controllers, h, L, navigate } from '../dom.js';

export async function renderGmView(host, mode = 'gm') {
  const gm = controllers.routes.gm;
  const sections = gm.sections || [];
  const gmState = gm.getState?.() || {};
  const auditTabs = gmState.auditTabs || ['summary', 'rsa', 'tls', 'gm'];
  const selfTestOut = h('pre', { class: 'min-hit-out' }, L('点击「运行国密模块自检」验证 SM2/SM3/SM4/SM9/ZUC 可用性。', 'Click Run SM Self-Test to verify SM2/SM3/SM4/SM9/ZUC readiness.'));

  const runSelfTest = async () => {
    selfTestOut.textContent = L('正在检测国密模块…', 'Testing GM modules...');
    try {
      const res = await gm.runSelfTest();
      selfTestOut.textContent = JSON.stringify(res, null, 2);
    } catch (err) {
      selfTestOut.textContent = String(err?.message || err);
    }
  };

  const navRow = h('div', { class: 'min-seg-row' },
    h('button', { type: 'button', 'aria-pressed': String(mode === 'gm'), onclick: () => navigate('#/gm') }, L('国密合规总览', 'GM Hub')),
    h('button', { type: 'button', 'aria-pressed': String(mode === 'audit'), onclick: () => navigate('#/audit') }, L('算法合规审计', 'Audit')),
    h('button', { type: 'button', 'aria-pressed': String(mode === 'eval'), onclick: () => navigate('#/gmeval') }, L('密评辅助', 'GM Eval')),
  );

  const quickOps = ['sm2', 'sm2KeyGen', 'sm3', 'sm4', 'sm9', 'zuc'].map((id) =>
    h('button', { type: 'button', onclick: () => navigate(`#/op/${id}`) }, id.toUpperCase()),
  );

  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('h1', null, mode === 'audit' ? L('密码算法合规审计', 'Cryptographic Algorithm Audit') : (mode === 'eval' ? L('商用密码应用安全性评估', 'GM Evaluation') : L('国密合规工作台', 'GM Compliance Hub'))),
      navRow,
      h('div', { class: 'min-card' },
        h('strong', null, L('国密核心算子直达', 'Core GM Operations')),
        h('div', { class: 'min-row' }, ...quickOps),
      ),
      h('div', { class: 'min-card' },
        h('div', { class: 'min-row' },
          h('strong', null, L('国密模块就绪自检', 'GM Module Readiness Self-Test')),
          h('button', { type: 'button', 'data-ui-role': 'Button', 'data-ui-slot': 'run', onclick: runSelfTest }, L('运行国密模块自检', 'Run SM Self-Test')),
        ),
        selfTestOut,
      ),
      h('div', { class: 'min-card' },
        h('strong', null, L('合规维度与审计分区', 'Compliance Sections & Audit Tabs')),
        h('p', null, L(`分区：${sections.map((s) => s.id || s).join(' · ')}`, `Sections: ${sections.map((s) => s.id || s).join(' · ')}`)),
        h('p', null, L(`审计页签：${auditTabs.map((t) => t.id || t).join(' · ')}`, `Audit Tabs: ${auditTabs.map((t) => t.id || t).join(' · ')}`)),
      ),
    ),
  );
}
