'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
for(const version of ['22.24.0', '24.24.0', '26.15.0']) {
  const raw = fs.readFileSync('results/base58-pr-' + version + '.jsonl', 'utf8');
  const rows = raw.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(rows.length, 4);
  for(const {length, op, samples} of rows) {
    const [release, candidate] = samples.map(values => {
      assert.equal(values.length, 11);
      return values.sort((a, b) => a - b)[5];
    });
    console.log(version, length, op, release.toFixed(3), candidate.toFixed(3),
      (release / candidate).toFixed(2) + 'x');
  }
}
