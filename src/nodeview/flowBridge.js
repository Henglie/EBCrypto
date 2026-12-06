import { cloneGraph, emptyGraph, createNode } from './core/graph.js';
import { defaultDirectionOf, resolveOp } from './core/runtime.js';
import { stableStringify } from './core/graph.js';
import { loadGraphOps } from './core/loader.js';

const semantic = graph => stableStringify({ nodes: graph.nodes.map(({ id, opId, direction, params, disabled }) => ({ id, opId, direction, params, disabled: !!disabled })), edges: graph.edges });
const refused = message => ({ ok: false, reason: message });

/** Retain the original flow envelope so unchanged recipes round-trip exactly, including optional fields. */
export async function flowToGraph(flow, { sources = {} } = {}) {
  if (!flow || !Array.isArray(flow.nodes)) return refused('The recipe does not contain a node list');
  if (flow.nodes.some(n => n.kind === 'control')) return refused('Control-flow steps require the flow view');
  if (flow.nodes.some(n => n.breakpoint === true)) return refused('Execution breakpoints currently require the flow view');
  await loadGraphOps(flow, sources);
  const graph = emptyGraph(), ids = new Set();
  for (const [index, original] of flow.nodes.entries()) {
    const id = original.id || original.uid || `flow-${index + 1}`;
    if (ids.has(id)) return refused('Duplicate recipe node id');
    ids.add(id);
    const op = resolveOp(original.opId);
    if (op?.fields?.length) return refused('Structured field steps need an explicit node-port mapping');
    graph.nodes.push(createNode({ ...original, id, direction: original.dir || defaultDirectionOf(op), x: 300 + index * 300, y: 100 }));
  }
  if (Array.isArray(flow.edges)) {
    graph.edges = flow.edges.map((edge, i) => ({ id: `flow-edge-${i + 1}`, from: { node: edge.from, port: 'out' }, to: { node: edge.to, port: 'in' } }));
  } else for (let i = 1; i < graph.nodes.length; i++) graph.edges.push({ id: `flow-edge-${i}`, from: { node: graph.nodes[i - 1].id, port: 'out' }, to: { node: graph.nodes[i].id, port: 'in' } });
  if (graph.nodes.length) {
    let id = 'flow-input'; while (ids.has(id)) id += '-1';
    const bytes = flow.fileBytes || flow.rawBytes;
    const source = createNode({ id, opId: '@input', x: 0, y: 100, params: bytes ? { kind: 'file', value: { name: flow.fileName || 'input.bin', bytes } } : { kind: 'text', value: flow.input ?? flow.ioIn ?? '' } });
    const roots = graph.nodes.filter(n => !graph.edges.some(e => e.to.node === n.id));
    graph.nodes.unshift(source);
    for (const target of roots) if (resolveOp(target.opId)?.io !== 'none') graph.edges.unshift({ id: `flow-input-${target.id}`, from: { node: id, port: 'out' }, to: { node: target.id, port: 'in' } });
  }
  return { ok: true, graph, origin: { flow: cloneGraph(flow), semantic: semantic(graph) } };
}

export function graphToFlow(graph, origin) {
  const outgoing = new Map(graph.nodes.map(n => [n.id, []])), incoming = new Map(graph.nodes.map(n => [n.id, []]));
  for (const edge of graph.edges) {
    if (edge.from.port !== 'out' || edge.to.port !== 'in') return refused('Parameter, field and file ports need the node view');
    outgoing.get(edge.from.node)?.push(edge.to.node); incoming.get(edge.to.node)?.push(edge.from.node);
  }
  if (graph.groups.length || graph.nodes.some(n => n.opId.startsWith('@') && !['@input','@output'].includes(n.opId))) return refused('Groups and data-adapter nodes need the node view');
  if ([...outgoing.values(), ...incoming.values()].some(edges => edges.length > 1)) return refused('Branches and merges need the node view');
  if (!graph.nodes.length) return { ok: true, flow: { nodes: [], input: '' } };
  const roots = graph.nodes.filter(n => !incoming.get(n.id).length);
  if (roots.length !== 1) return refused('Multiple independent inputs need the node view');
  const byId = new Map(graph.nodes.map(n => [n.id, n])), chain = [], seen = new Set();
  let next = roots[0].id;
  while (next) { if (seen.has(next)) return refused('Cycles cannot be represented as a flow'); seen.add(next); chain.push(byId.get(next)); next = outgoing.get(next)[0]; }
  if (seen.size !== graph.nodes.length) return refused('Disconnected nodes cannot be represented as a flow');
  if (origin && origin.semantic === semantic(graph)) return { ok: true, flow: cloneGraph(origin.flow) };
  const originalNodes = origin?.flow?.nodes || [];
  const nodes = chain.filter(n => !n.opId.startsWith('@')).map(node => {
    const previous = originalNodes.find(n => (n.id || n.uid) === node.id);
    return { ...(previous || {}), id: node.id, uid: previous?.uid || node.id, opId: node.opId, dir: node.direction, params: cloneGraph(node.params), disabled: !!node.disabled };
  });
  const source = chain.find(n => n.opId === '@input'), params = source?.params || {};
  if (source && !['text','file'].includes(params.kind || 'text')) return refused('Encoded byte sources need the node view');
  return { ok: true, flow: { ...(origin?.flow || {}), nodes,
    ...(Array.isArray(origin?.flow?.edges) ? { edges: nodes.slice(1).map((n, i) => ({ from: nodes[i].id, to: n.id })) } : {}),
    input: params.kind === 'file' ? '' : params.value || '',
    ...(params.kind === 'file' ? { inputKind: 'bytes', fileBytes: params.value?.bytes, fileName: params.value?.name } : { inputKind: 'text' }) } };
}
