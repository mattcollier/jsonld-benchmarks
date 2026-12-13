'use strict';

const assert = require('node:assert/strict');
const runs = require('node:fs').readFileSync('results/ed25519-keys.jsonl',
  'utf8').trim().split('\n').map(line => JSON.parse(line));
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = (sorted.length - 1) / 2;
  return (sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2;
}
for(const config of ['released', 'optimized']) {
  const group = runs.filter(r => r.config === config);
  assert.deepEqual(group.map(r => r.reverse), [false, true, false, true]);
  const time = mode => group.map(({rows}) => {
    assert.equal(rows.length, 7);
    return rows.reduce((sum, r) => sum + median(r[mode]), 0) / rows.length;
  });
  const original = time('original');
  console.log(config, 'original', median(original).toFixed(2));
  for(const mode of ['reuse', 'project']) {
    const values = time(mode);
    const gains = values.map((us, i) => 100 * (1 - us / original[i]));
    console.log(mode, median(values).toFixed(2), median(gains).toFixed(2),
      gains.map(n => n.toFixed(2)));
  }
}
for(const stage of Object.keys(runs[0].stages)) {
  console.log(stage, median(runs.map(r => r.stages[stage].candidate)).toFixed(2));
}
