/*
 * src/ui-minimal/views/recipeView.js — Recipe Pipeline (#/recipe) & Headless Node Graph (#/nodes).
 */
import { engine, controllers, h, L, opTitle, navigate } from '../dom.js';

export async function renderRecipeView(host, mode = 'recipe') {
  const rc = controllers.routes.recipe;

  const inArea = h('textarea', {
    class: 'min-io-area',
    'data-ui-role': 'TextArea',
    'data-ui-slot': 'input',
    placeholder: L('配方输入…', 'Recipe input...'),
  }, rc.getState().input || '');

  const outArea = h('textarea', {
    class: 'min-io-area',
    'data-ui-role': 'TextArea',
    'data-ui-slot': 'output',
    readonly: true,
    placeholder: L('烘焙输出…', 'Baked output...'),
  }, rc.getState().output || '');

  const statusEl = h('span', { role: 'status', 'aria-live': 'polite' }, '');
  const stepsEl = h('div', { class: 'min-section' });
  const addInput = h('input', {
    type: 'text',
    list: 'minRecipeOpsList',
    placeholder: L('输入算子 ID 添加步骤（如 base64 / hex / rot13）', 'Op ID to add (e.g. base64, hex, rot13)'),
  });
  const opDatalist = h('datalist', { id: 'minRecipeOpsList' },
    ...engine.OPS.slice(0, 300).map((op) => h('option', { value: op.id }, opTitle(op))),
  );

  const renderSteps = () => {
    const st = rc.getState();
    if (!st.steps.length) {
      stepsEl.replaceChildren(h('p', null, L('当前配方无步骤，请从上方添加算子。', 'No steps yet. Add an operation above.')));
      return;
    }
    stepsEl.replaceChildren(...st.steps.map((step, idx) => h('div', { class: 'min-card' },
      h('div', { class: 'min-row' },
        h('strong', null, `${idx + 1}. ${opTitle(engine.getOp(step.opId)) || step.opId}`),
        h('small', { class: 'min-mono' }, `[${step.dir || 'decode'}]`),
        h('button', {
          type: 'button',
          onclick: () => {
            rc.updateStep?.(idx, { dir: step.dir === 'encode' ? 'decode' : 'encode' });
            renderSteps();
          },
        }, L('切换方向', 'Toggle Dir')),
        h('button', {
          type: 'button',
          disabled: idx === 0,
          onclick: () => { rc.moveStep(idx, idx - 1); renderSteps(); },
        }, '↑'),
        h('button', {
          type: 'button',
          disabled: idx === st.steps.length - 1,
          onclick: () => { rc.moveStep(idx, idx + 1); renderSteps(); },
        }, '↓'),
        h('button', {
          type: 'button',
          onclick: () => { rc.removeStep(idx); renderSteps(); },
        }, L('移除', 'Remove')),
      ),
    )));
  };

  const bakeNow = async () => {
    rc.setInput(inArea.value);
    statusEl.textContent = L('烘焙中…', 'Baking...');
    const res = await rc.bake();
    if (res.ok) {
      outArea.value = res.output ?? '';
      statusEl.textContent = L('烘焙完成', 'Bake complete');
    } else {
      statusEl.textContent = L(`失败：${res.error}`, `Error: ${res.error}`);
    }
  };

  const addStepBtn = h('button', {
    type: 'button',
    onclick: async () => {
      const id = addInput.value.trim();
      if (!id) return;
      const res = await rc.addStep(id, { dir: 'decode' });
      if (res?.ok === false) {
        statusEl.textContent = L(`未知算子：${id}`, `Unknown op: ${id}`);
      } else {
        addInput.value = '';
        renderSteps();
      }
    },
  }, L('添加步骤', 'Add Step'));

  renderSteps();

  host.replaceChildren(
    h('section', { class: 'min-section' },
      h('div', { class: 'min-row' },
        h('h1', null, mode === 'nodes' ? L('配方节点图（无头拓扑视图）', 'Recipe Node Graph (Headless)') : L('配方链', 'Recipe Pipeline')),
        h('button', { type: 'button', onclick: () => navigate(mode === 'nodes' ? '#/recipe' : '#/nodes') },
          mode === 'nodes' ? L('切换列表视图', 'List View') : L('切换节点视图', 'Node View')),
      ),
      h('div', { class: 'min-row' },
        addInput,
        opDatalist,
        addStepBtn,
        h('button', { type: 'button', 'data-ui-role': 'Button', 'data-ui-slot': 'run', onclick: bakeNow }, L('执行烘焙', 'Bake')),
        h('button', { type: 'button', onclick: () => { rc.undo(); renderSteps(); } }, L('撤销', 'Undo')),
        h('button', { type: 'button', onclick: () => { rc.redo(); renderSteps(); } }, L('重做', 'Redo')),
        h('button', {
          type: 'button',
          onclick: () => {
            const json = JSON.stringify(rc.exportJson(), null, 2);
            navigator.clipboard?.writeText(json).catch(() => {});
            statusEl.textContent = L('已复制脱敏配方 JSON', 'Copied sanitized recipe JSON');
          },
        }, L('复制配方 JSON', 'Copy JSON')),
        statusEl,
      ),
      stepsEl,
      h('div', { class: 'min-grid-2' },
        h('div', { class: 'min-card' }, h('strong', null, L('输入', 'Input')), inArea),
        h('div', { class: 'min-card' }, h('strong', null, L('输出', 'Output')), outArea),
      ),
    ),
  );
}
