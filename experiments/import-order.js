'use strict';

// Inject a failed import and count the canonicalizations that precede it.
const assert = require('node:assert/strict');
const path = require('node:path');
const {subtle} = require('node:crypto').webcrypto;
const {DataIntegrityProof} = require('../../data-integrity/lib/index.js');
const {docs, documentLoader} = require('../credentials');
const repo = 'ecdsa-rdfc-2019-cryptosuite';
const {curveFixtures} = require('../../' + repo + '/test/test-vectors.js');

async function probe(dir) {
  const {cryptosuite} = require(path.resolve(dir, repo, 'lib/index.js'));
  for(const {curve, keyMaterial} of curveFixtures) {
    let conversions = 0;
    const suite = new DataIntegrityProof({cryptosuite: {
      ...cryptosuite,
      canonize(...args) {
        ++conversions;
        return cryptosuite.canonize(...args);
      }
    }});
    const {'@context': context, ...proof} = docs.integrity;
    proof.cryptosuite = cryptosuite.name;
    const vm = {'@context': 'https://w3id.org/security/multikey/v1',
      type: 'Multikey', id: proof.verificationMethod,
      publicKeyMultibase: keyMaterial.publicKeyMultibase};
    const failure = new Error('Simulated import failure');
    const original = subtle.importKey;
    try {
      subtle.importKey = async () => { throw failure; };
      const result = await suite.verifyProof({
        proof, document: docs.vc2, documentLoader: async url =>
          url === vm.id ? {document: vm} : documentLoader(url)
      });
      assert.equal(result.verified, false);
      assert.equal(result.error, failure);
      console.log(curve, conversions, 'canonicalizations before import failure');
    } finally {
      delete subtle.importKey;
      assert.equal(subtle.importKey, original);
    }
  }
}

(async () => {
  for(const dir of process.argv.slice(2)) {
    await probe(dir);
  }
})();
