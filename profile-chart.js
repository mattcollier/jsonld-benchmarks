'use strict';

const fs = require('node:fs');

function section(file) {
  switch(file) {
    case 'context.js':
    case 'ContextResolver.js':
    case 'ResolvedContext.js':
      return 'Context processing';
    case 'expand.js':
      return 'Expansion';
    case 'nodeMap.js':
    case 'toRdf.js':
      return 'Node map & RDF';
    case 'jsonld.js':
      return 'API & options';
    default:
      return 'Utilities & other';
  }
}

module.exports = ({revision, cpu, node, iterations, runs}) => {
  const totals = {};
  const detail = {};
  let calls = 0;
  for(const {credentials} of runs) {
    const entries = Object.values(credentials).flatMap(Object.entries)
      .filter(([name]) => name !== 'Idle');
    const samples = entries.reduce((sum, [, count]) => sum + count, 0);
    calls += iterations * Object.keys(credentials).length;
    for(const [key, count] of entries) {
      const share = 100 * count / samples / runs.length;
      let name = key;
      if(key.startsWith('JSON-LD/')) {
        name = 'jsonld.js';
        const part = section(key.slice(8));
        detail[part] = (detail[part] || 0) + share;
      }
      totals[name] = (totals[name] || 0) + share;
    }
  }
  const ld = totals['jsonld.js'];
  if(!ld || !totals['Ed25519 verification'] || !detail['Context processing']) {
    throw new Error('Check profiler frame names and processor path.');
  }

  const ink = '#142f4b';
  const teal = '#007565';
  const muted = '#496179';
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="620" ' +
    'viewBox="0 0 1080 620" font-family="Arial, sans-serif">',
    '<title>Ed25519Signature2020 verification CPU profile</title>'
  ];
  function label(x, y, value, size = 18, color = ink, weight = 400) {
    const text = String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    svg.push(`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" ` +
      `font-weight="${weight}">${text}</text>`);
  }
  function rect(x, y, width, height, fill, rx = 4) {
    svg.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" ` +
      `fill="${fill}" rx="${rx}"/>`);
  }
  const pct = v => v.toFixed(1) + '%';
  const sorted = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]);
  rect(0, 0, 1080, 620, '#f8fafc', 16);
  label(36, 52, 'Where signature verification spends CPU time', 34, ink, 700);
  label(36, 88, `Ed25519Signature2020   ·   ${calls.toLocaleString('en-US')} ` +
    `warm verifications   ·   ${cpu}   ·   Node ${node}   ·   ${revision.slice(0, 7)}`,
  18, muted);
  label(36, 151, 'Share of all non-idle samples', 22, ink, 700);
  const rows = sorted(totals);
  for(const [i, [name, value]] of rows.entries()) {
    const y = 198 + i * 46;
    const width = 302 * value / rows[0][1];
    const color = name === 'jsonld.js' ? teal : i === 0 ? ink : '#6486a6';
    label(36, y, name, 18, color === teal ? teal : ink, i < 2 ? 700 : 400);
    rect(246, y - 17, width.toFixed(2), 20, color);
    label(258 + width, y, pct(value), 18, ink, 700);
  }
  rect(646, 119, 398, 432, '#e0f3ef', 16);
  label(670, 155, 'Inside jsonld.js', 23, teal, 700);
  label(670, 183, 'Share of JSON-LD samples only', 17, muted);
  for(const [i, [name, value]] of sorted(detail).entries()) {
    const y = 222 + i * 54;
    label(670, y, name);
    label(956, y, pct(100 * value / ld), 18, teal, 700);
    rect(670, y + 10, 346, 9, '#c5e2dd');
    rect(670, y + 10, (346 * value / ld).toFixed(2), 9, teal);
  }
  label(670, 504, 'Context processing accounts for', 18, ink);
  label(670, 530, pct(detail['Context processing']) +
    ' of all verification samples.', 18, teal, 700);
  label(36, 591, `V8 CPU profiler   ·   Mean of ${runs.length} passes   ·   ` +
    'Local document loader   ·   Signing and warm-up excluded', 17, muted);
  svg.push('</svg>');
  fs.writeFileSync('results/profile.svg', svg.join('\n') + '\n');
};

if(require.main === module) {
  module.exports(require('./results/profile.json'));
}
