'use strict';
const fs = require('node:fs');
const path = require('node:path');
const kinds = new Set(['input','state','derived','validation','calculation','output','artifact','assumption','proposal','status']);
const states = new Set(['canonical-input','manual','confirmed','derived','proposal','actual','status','artifact','assumption']);
const scopes = new Set(['per-direction','shared','active-direction','none']);
const edgeTypes = new Set(['data','validation','status','event','serialization','render','package','test','reference']);

function validate(map, root = process.cwd()) {
  const errors = [];
  if (!map || map.schemaVersion !== '1.0') errors.push('schemaVersion must be 1.0');
  if (!/^[0-9a-f]{40}$/.test(map?.baselineSha || '')) errors.push('baselineSha must be immutable SHA');
  const ids = new Set();
  for (const node of map?.nodes || []) {
    if (!node.id || ids.has(node.id)) errors.push(`duplicate/missing node id: ${node.id}`); ids.add(node.id);
    if (!kinds.has(node.kind)) errors.push(`unknown node kind: ${node.id}`);
    if (!states.has(node.valueState)) errors.push(`unknown value state: ${node.id}`);
    if (!scopes.has(node.directionScope)) errors.push(`unknown direction scope: ${node.id}`);
    for (const key of ['units','modelScope','nullSemantics','invalidation','source']) if (!String(node[key] || '').trim()) errors.push(`missing ${key}: ${node.id}`);
    const ref = node.producer || {};
    if (!ref.file || !fs.existsSync(path.join(root, ref.file))) errors.push(`missing producer file: ${node.id}`);
    else if (ref.symbol && !fs.readFileSync(path.join(root, ref.file), 'utf8').includes(ref.symbol)) errors.push(`missing producer symbol: ${node.id}`);
  }
  const edgeIds = new Set(), graph = new Map();
  for (const edge of map?.edges || []) {
    if (!edge.id || edgeIds.has(edge.id)) errors.push(`duplicate/missing edge id: ${edge.id}`); edgeIds.add(edge.id);
    if (!ids.has(edge.from) || !ids.has(edge.to)) errors.push(`dangling edge: ${edge.id}`);
    if (!edgeTypes.has(edge.type)) errors.push(`unknown edge type: ${edge.id}`);
    for (const key of ['condition','nullSemantics','invalidation']) if (!String(edge[key] || '').trim()) errors.push(`missing ${key}: ${edge.id}`);
    if (edge.computation === true) (graph.get(edge.from) || graph.set(edge.from, []).get(edge.from)).push(edge.to);
    if ((edge.from.startsWith('sgu.') || edge.from.startsWith('stageb.') || edge.from === 'chodor.info') && edge.to.startsWith('sgn.')) errors.push(`forbidden SGU/Chodor feedback: ${edge.id}`);
  }
  const visiting = new Set(), visited = new Set();
  function visit(id) { if (visiting.has(id)) { errors.push(`forbidden computation cycle at ${id}`); return; } if (visited.has(id)) return; visiting.add(id); for (const to of graph.get(id) || []) visit(to); visiting.delete(id); visited.add(id); }
  for (const id of graph.keys()) visit(id);
  const testIds = new Set();
  for (const test of map?.tests || []) { if (!test.id || testIds.has(test.id)) errors.push(`duplicate/missing test id: ${test.id}`); testIds.add(test.id); if (!test.file || !fs.existsSync(path.join(root, test.file))) errors.push(`missing test file: ${test.id}`); }
  for (const event of map?.events || []) { if (!event.id || !ids.has(event.source) || !Array.isArray(event.invalidates) || !event.invalidates.length) errors.push(`invalid event: ${event.id}`); for (const id of event.invalidates || []) if (!ids.has(id)) errors.push(`event dangling target: ${event.id}`); }
  return { ok: errors.length === 0, errors };
}
if (require.main === module) { const file = process.argv[2] || 'review/dependencies/dependency-map.json'; const result = validate(JSON.parse(fs.readFileSync(file, 'utf8'))); if (!result.ok) { console.error(result.errors.join('\n')); process.exitCode = 1; } else console.log('dependency map: valid'); }
module.exports = { validate };
