'use strict';
const assert = require('node:assert/strict');
const read = name => require('node:fs').readFileSync('results/' + name +
  '.jsonl', 'utf8').trim().split('\n').map(line => JSON.parse(line));
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = (sorted.length - 1) / 2;
  return (sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2;
}
const fmt = n => n.toFixed(3);
for(const {length, op, samples} of read('base58-micro')) {
  const [a, b] = samples.map(median);
  console.log(length, op, fmt(a), fmt(b), fmt(a / b));
}
const runs = read('base58');
for(const config of ['released', 'optimized']) {
  const group = runs.filter(r => r.config === config);
  assert.deepEqual(group.map(r => r.reverse), [false, true, false, true]);
  for(const op of ['sign', 'verify']) {
    const times = mode => group.map(({rows}) => {
      const fixtures = rows.filter(r => r.op === op);
      assert.equal(fixtures.length, 7);
      for(const row of fixtures) {
        assert.deepEqual(row.counts, op === 'sign' ? [['encode', 64]] :
          [['decode', 34], ['encode', 34], ['decode', 64], ['decode', 34]]);
      }
      return fixtures.reduce((sum, r) => sum + median(r.samples[mode]), 0) / 7;
    });
    const a = times('original');
    const b = times('candidate');
    const gains = a.map((v, i) => 100 * (1 - b[i] / v));
    console.log(config, op, fmt(median(a)), fmt(median(b)), fmt(median(gains)),
      gains.map(fmt));
  }
}
