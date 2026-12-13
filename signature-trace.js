'use strict';

const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {getHeapStatistics} = require('node:v8');
const {createHash} = require('node:crypto');

function wrap(target, key, inspect, undo) {
  const original = target[key];
  target[key] = function(...args) {
    const result = original.apply(this, args);
    inspect(args, result);
    return result;
  };
  undo.push(() => { target[key] = original; });
}

// Inspect one warm conversion at a time. No wrappers in allocation samples.
async function inspect({processor, run, expected}) {
  const load = createRequire(processor);
  const undo = [];
  const counts = {resolutions: 0, reads: 0, hits: 0, definitions: 0, terms: [],
    remote: 0, canonicalizations: 0, quads: 0};
  const resolver = load('./ContextResolver').prototype;
  const calls = key => () => ++counts[key];
  let nquads;
  try {
    wrap(resolver, 'resolve', calls('resolutions'), undo);
    wrap(resolver, '_resolveRemoteContext', calls('remote'), undo);
    wrap(load('./ResolvedContext').prototype, 'getProcessed', (_, result) => {
      ++counts.reads;
      if(result) {
        ++counts.hits;
      }
    }, undo);
    wrap(load('./context'), 'createTermDefinition', ([{term}]) => {
      ++counts.definitions;
      counts.terms.push(term);
    }, undo);
    wrap(createRequire(require.resolve('jsonld-signatures'))('rdf-canonize'),
      'canonize', ([dataset]) => {
        ++counts.canonicalizations;
        counts.quads += dataset.length;
      }, undo);
    nquads = await run();
    assert.deepEqual(createHash('sha256').update(nquads).digest(),
      Buffer.from(expected));
    assert.equal(counts.canonicalizations, 1);
  } finally {
    for(const restore of undo.reverse()) {
      restore();
    }
  }
  return counts;
}

async function allocated(run) {
  const bytes = () => getHeapStatistics().total_allocated_bytes;
  assert.ok(global.gc && Number.isFinite(bytes()), 'Use Node 26 with --expose-gc');
  for(let i = 0; i < 80; ++i) {
    await run();
  }
  const samples = [];
  for(let batch = 0; batch < 5; ++batch) {
    global.gc();
    const start = bytes();
    for(let i = 0; i < 200; ++i) {
      await run();
    }
    samples.push((bytes() - start) / 200);
  }
  return samples.sort((a, b) => a - b)[2];
}

module.exports = async function trace({
  processor, Suite, name, document, proof, loader, data, verifyData
}) {
  const suite = new Suite();
  const options = {document, documentLoader: loader};
  const row = {name};
  for(const [phase, run, expected] of [
    ['document', () => suite.canonize(document, options), data.slice(32)],
    ['proof', () => suite.canonizeProof(proof, options), data.slice(0, 32)]
  ]) {
    await run();
    row[phase] = await inspect({processor, run, expected});
    row[phase].bytes = await allocated(run);
  }
  row.verifyDataBytes = await allocated(verifyData);
  return row;
};
