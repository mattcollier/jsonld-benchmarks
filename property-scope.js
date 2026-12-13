'use strict';

const assert = require('node:assert/strict');
const {measure, rdf} = require('./measure');

// Capture both inputs from a real verification, then time them separately
// with the same options on each processor. Restore toRDF before timing.
module.exports = async function({verify, processors}) {
  const [candidate] = processors;
  return verify(async ({name, jobs, check}) => {
    const inputs = [];
    const original = candidate.toRDF;
    try {
      candidate.toRDF = function(...args) {
        inputs.push(args);
        return original.apply(this, args);
      };
      check(await jobs[0]());
    } finally {
      candidate.toRDF = original;
    }
    const proof = inputs.find(([doc]) => doc.type === 'Ed25519Signature2020');
    const document = inputs.find(args => args !== proof);
    assert(inputs.length === 2 && proof && document, name);
    return {
      proof: await rdf(name, processors, ...proof, 180),
      document: await rdf(name, processors, ...document, 180),
      verify: await measure({name, jobs, check, iterations: 50})
    };
  });
};
