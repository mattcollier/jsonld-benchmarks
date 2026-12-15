'use strict';
const assert = require('node:assert/strict');
const rows = require('node:fs').readFileSync('results/zcap-gzip.jsonl', 'utf8')
  .trim().split('\n').map(line => JSON.parse(line));
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return (sorted[mid] + sorted[Math.floor((values.length - 1) / 2)]) / 2;
};
const delta = [];
for(const node of new Set(rows.map(r => r.node))) {
  for(const depth of [0, 1, 2, 5]) {
    const group = rows.filter(r => r.depth === depth && r.node === node);
    assert.equal(group.length, 3);
    const times = group.map(({samples, bursts, headerBytes}) => {
      const [a, b] = samples.map(median);
      assert(samples.every(v => v.length === 14));
      assert(bursts.every(v => v.length === 30));
      assert(headerBytes.every(v => v.length === 1));
      if(depth) {
        delta.push(headerBytes[1][0] - headerBytes[0][0]);
      }
      return [a, b, (1 - b / a) * 100, ...['ms', 'delayMs'].flatMap(key =>
        bursts.map(v => median(v.map(t => t[key]))))];
    });
    const values = times[0].map((_, i) =>
      median(times.map(t => t[i])).toFixed(2));
    console.log('|', [node, depth, ...values].join(' | '), '|');
  }
}
console.log('Header byte delta range', Math.min(...delta), Math.max(...delta));
