/*!
 * Run with node scoped-contexts.js <candidate> [reference].
 * Both checkouts use their own installed dependencies. No network is needed.
 */
'use strict';

const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const path = require('node:path');

const paths = process.argv.slice(2);
if(paths.length < 1 || paths.length > 2) {
  console.error('Usage: node scoped-contexts.js <candidate> [reference]');
  process.exit(1);
}
const processors = paths.map(dir => require(path.resolve(dir)));

function makeDocument(terms, scopedNodes) {
  const context = {
    type: '@type',
    Scoped: {
      '@id': 'urn:example:Scoped',
      '@context': {value: 'urn:example:value'}
    }
  };
  for(let i = 0; i < terms; ++i) {
    context[`t${i}`] = `urn:example:t${i}`;
  }
  // Hold the number of nodes fixed as the number of scoped nodes changes.
  const graph = Array.from({length: 10}, (_, i) =>
    i < scopedNodes ? {type: 'Scoped', value: 'example'} : {t0: 'example'});
  return {'@context': context, '@graph': graph};
}

async function measure(terms, scopedNodes) {
  const doc = makeDocument(terms, scopedNodes);
  const options = {safe: true, base: null};
  const expected = await processors[0].toRDF(doc, options);
  assert.equal(expected.length, 10 + scopedNodes);
  const samples = processors.map(() => []);
  const iterations = terms > 100 ? 20 : 80;
  // Rotate execution order and discard the first five batches.
  for(let batch = 0; batch < 16; ++batch) {
    for(let i = 0; i < processors.length; ++i) {
      const index = (batch + i) % processors.length;
      const processor = processors[index];
      let result;
      const start = performance.now();
      for(let n = 0; n < iterations; ++n) {
        result = await processor.toRDF(doc, options);
      }
      const us = (performance.now() - start) * 1000 / iterations;
      assert.deepEqual(result, expected);
      if(batch >= 5) {
        samples[index].push(us);
      }
    }
  }
  const [current, reference] = samples.map(values =>
    values.sort((a, b) => a - b)[Math.floor(values.length / 2)]);
  const row = {terms, scopedNodes, currentUs: current.toFixed(2)};
  if(reference !== undefined) {
    row.referenceUs = reference.toFixed(2);
    row.reductionPct = (100 * (1 - current / reference)).toFixed(1);
  }
  return row;
}

async function main() {
  const rows = [];
  for(const [terms, scoped] of [[5, 0], [100, 0], [100, 1], [100, 10],
    [500, 10]]) {
    rows.push(await measure(terms, scoped));
  }
  console.table(rows);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
