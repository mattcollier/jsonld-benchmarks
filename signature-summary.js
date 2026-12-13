'use strict';

const report = require('./results/combined-profile.json');
const trace = require('./results/combined-trace.json');
const median = values => [...values].sort((a, b) => a - b)[2];
const shares = {};
for(const {credentials} of report.runs) {
  const counts = {};
  let total = 0;
  for(const row of Object.values(credentials)) {
    for(const [key, n] of Object.entries(row)) {
      if(key === 'Idle') {
        continue;
      }
      const group = key.startsWith('JSON-LD/') ? 'JSON-LD' :
        key.startsWith('Signatures/') ? 'Signatures' : key;
      counts[group] = (counts[group] || 0) + n;
      total += n;
    }
  }
  for(const [key, n] of Object.entries(counts)) {
    shares[key] = (shares[key] || 0) + n / total * 100 / report.runs.length;
  }
}
console.table(shares);
const allocations = trace.map(({name, verifyDataBytes}) => ({
  name, verify: median(report.allocatedBytes[name]), verifyDataBytes
}));
console.table(allocations);
for(const key of ['verify', 'verifyDataBytes']) {
  console.log(key, allocations.reduce((n, row) => n + row[key], 0));
}
