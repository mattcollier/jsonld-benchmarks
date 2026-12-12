'use strict';

const assert = require('node:assert/strict');

exports.measure = async function({name, jobs, iterations, check, batches = 11}) {
  const samples = jobs.map(() => []);
  for(let batch = 0; batch < batches + 5; ++batch) {
    for(let i = 0; i < jobs.length; ++i) {
      const index = (batch + i) % jobs.length;
      const run = jobs[index];
      let result;
      const start = performance.now();
      for(let n = 0; n < iterations; ++n) {
        result = await run();
      }
      const us = (performance.now() - start) * 1000 / iterations;
      check(result);
      if(batch >= 5) {
        samples[index].push(us);
      }
    }
  }
  const [candidate, reference] = samples.map(values =>
    [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]);
  return {name, candidate, reference, iterations, samples};
};

exports.rdf = async function(name, processors, doc, options, iterations, count) {
  const jobs = processors.map(p => () => p.toRDF(doc, options));
  const expected = await jobs.at(-1)();
  assert.ok(expected.length > 0, name);
  if(count !== undefined) {
    assert.equal(expected.length, count);
  }
  return exports.measure({
    name, jobs, iterations, check: result => assert.deepEqual(result, expected)
  });
};

exports.print = rows => console.table(rows.map(({name, candidate, reference}) =>
  ({name, candidateUs: candidate.toFixed(2), referenceUs: reference?.toFixed(2),
    reductionPct: reference && (100 * (1 - candidate / reference)).toFixed(1)})));
