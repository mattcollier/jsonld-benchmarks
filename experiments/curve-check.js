'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {subtle} = require('node:crypto').webcrypto;
const {DataIntegrityProof} = require('../../data-integrity/lib/index.js');
const {docs, documentLoader} = require('../credentials');
const repo = 'ecdsa-rdfc-2019-cryptosuite';
const {cryptosuite} = require(path.resolve(process.argv[2], repo, 'lib/index.js'));
const keys = require('node:module').createRequire(
  require.resolve('../../' + repo + '/lib/index.js'))('@digitalbazaar/ecdsa-multikey');
const jsigs = require('jsonld-signatures');

async function main() {
  const suite = new DataIntegrityProof({cryptosuite});
  const options = () => ({suite, purpose: new jsigs.purposes.AssertionProofPurpose()});
  const controller = 'did:example:issuer';
  const id = controller + '#same-id';
  const fixtures = [];
  for(const curve of ['P-256', 'P-384', 'P-256']) {
    const key = await keys.generate({curve, controller, id});
    const vm = await key.export({publicKey: true, includeContext: true});
    const signed = await jsigs.sign({...docs.vc2}, {
      ...options(), documentLoader,
      suite: new DataIntegrityProof({cryptosuite, signer: key.signer()})
    });
    fixtures.push({vm, signed});
  }
  async function verify(index, method = fixtures[index].vm) {
    const result = await jsigs.verify(fixtures[index].signed, {
      ...options(),
      documentLoader: async url => {
        if(url === id) {
          return {document: {...method}, documentUrl: id};
        }
        if(url === controller) {
          return {document: {'@context': 'https://www.w3.org/ns/did/v1',
            id: controller, assertionMethod: [id]}, documentUrl: url};
        }
        return documentLoader(url);
      }
    });
    return result.verified;
  }
  const original = subtle.importKey;
  let calls = 0;
  try {
    subtle.importKey = function(...args) {
      ++calls;
      return original.apply(this, args);
    };
    const counts = [];
    for(const i of [0, 0, 1, 0, 2, 2]) {
      calls = 0;
      assert.equal(await verify(i), true);
      counts.push(calls);
    }
    assert.deepEqual(counts, [2, 1, 2, 2, 2, 1]);
    console.log('Imports across key rotation', counts);
  } finally {
    delete subtle.importKey;
  }
  assert.equal(await verify(0, fixtures[2].vm), false);
  assert.equal(await verify(1, fixtures[0].vm), false);
  const concurrent = Array.from({length: 36}, (_, n) => verify(n % 3));
  assert.ok((await Promise.all(concurrent)).every(Boolean));
  console.log('Unrelated keys rejected and concurrent proofs verified');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
