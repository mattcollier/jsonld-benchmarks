'use strict';

const assert = require('node:assert/strict');
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[1] + sorted[2]) / 2;
}
for(const file of process.argv.slice(2)) {
  const runs = require('./results/' + file + '.json');
  assert.equal(runs.length, 4);
  console.log(file);
  for(const {curve} of runs[0].suites) {
    const suites = runs.map(run => run.suites.find(s => s.curve === curve));
    console.log(curve, 'verifier µs', median(suites.map(s => s.verifierUs)).toFixed(2));
    for(const mode of ['sign', 'verify']) {
      if(!suites[0].rows[0][mode]) {
        continue;
      }
      const times = key => suites.map(s => s.rows.reduce(
        (sum, row) => sum + row[mode][key], 0) / s.rows.length);
      const a = times('candidate');
      const b = times('reference');
      const reductions = a.map((v, i) => 100 * (1 - v / b[i]));
      console.log(mode, 'reference → candidate (µs)', median(b).toFixed(2),
        median(a).toFixed(2), 'median speedup',
        median(b.map((v, i) => v / a[i])).toFixed(2), 'reduction (%)',
        median(reductions).toFixed(2), reductions.map(v => v.toFixed(2)));
    }
  }
}
