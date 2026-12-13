'use strict';

const assert = require('node:assert/strict');
const {measure} = require('./measure');

// Capture the suite's actual inputs, then replay them serially. During
// verification the two conversions overlap, so timing each promise in
// place would count some of the same work twice.
module.exports = async ({verify, processor}) => {
  const original = processor.toRDF;
  const inputs = [];
  processor.toRDF = function(...args) {
    inputs.push(args);
    return original.apply(this, args);
  };
  try {
    const rows = await verify(async ({name, jobs}) => {
      inputs.length = 0;
      await jobs[0]();
      const proof = inputs.find(([doc]) => doc.type === 'Ed25519Signature2020');
      const credential = inputs.find(args => args !== proof);
      assert(inputs.length === 2 && credential && proof, name);
      const replay = [credential, proof].map(args =>
        () => original.apply(processor, args));
      const {candidate, reference} = await measure({
        name, jobs: replay, iterations: 180,
        check: dataset => assert(dataset.length > 0, name)
      });
      return {name, credentialUs: candidate, proofUs: reference};
    });
    console.table(rows);
    const total = rows.reduce((sum, row) => sum + row.credentialUs + row.proofUs, 0);
    const proofs = rows.reduce((sum, row) => sum + row.proofUs, 0);
    console.log('Proof share of isolated RDF time', (100 * proofs / total).toFixed(1) + '%');
  } finally {
    processor.toRDF = original;
  }
};
