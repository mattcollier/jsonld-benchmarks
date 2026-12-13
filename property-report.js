'use strict';

const assert = require('node:assert/strict');
const {forward, reverse, control} = require('./results/property-scope.json');
assert.equal(forward.length, reverse.length);
const median = values => [...values].sort((a, b) => a - b)[values.length >> 1];
const pct = ratio => (100 * (1 - ratio)).toFixed(2) + '%';
for(const mode of ['proof', 'document', 'verify']) {
  const sum = (rows, key) => rows.reduce((n, row) => n + row[mode][key], 0);
  const ratio = rows => sum(rows, 'candidate') / sum(rows, 'reference');
  // The harness labels the first processor "candidate" even in reverse.
  const balanced = forward.map((rows, i) =>
    Math.sqrt(ratio(rows) / ratio(reverse[i])));
  console.log(mode, {
    forward: pct(median(forward.map(ratio))),
    reverse: pct(median(reverse.map(rows => 1 / ratio(rows)))),
    control: control.map(rows => pct(ratio(rows))),
    balanced: balanced.map(pct),
    median: pct(median(balanced)),
    speedup: (1 / median(balanced)).toFixed(2)
  });
}
