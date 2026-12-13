'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {subtle} = require('node:crypto').webcrypto;
const {docs, documentLoader} = require('./credentials');
const jsigs = require('jsonld-signatures');
const repo = 'ecdsa-rdfc-2019-cryptosuite';
const keys = require('node:module').createRequire(
  require.resolve('../' + repo + '/lib/index.js'))('@digitalbazaar/ecdsa-multikey');
const dirs = [process.argv[2], '..'];
const pairs = dirs.flatMap((di, i) => dirs.map((ec, j) => {
  const {DataIntegrityProof} = require(path.resolve(di, 'data-integrity/lib/index.js'));
  const {cryptosuite} = require(path.resolve(ec, repo, 'lib/index.js'));
  return {make: signer => new DataIntegrityProof({cryptosuite, signer}),
    imports: i && j ? 1 : 2};
}));

async function main() {
  const id = 'did:example:issuer#key';
  const controller = 'did:example:issuer';
  const fixtures = [];
  for(const curve of ['P-256', 'P-384', 'P-256']) {
    const key = await keys.generate({id, controller, curve});
    const vm = await key.export({publicKey: true, includeContext: true});
    const options = suite => ({
      suite, purpose: new jsigs.purposes.AssertionProofPurpose(),
      documentLoader: async url => {
        if(url === id) {
          return {document: {...vm}, documentUrl: url};
        }
        if(url === controller) {
          return {document: {'@context': 'https://www.w3.org/ns/did/v1',
            id: controller, assertionMethod: [id]}, documentUrl: url};
        }
        return documentLoader(url);
      }
    });
    const signed = await Promise.all(pairs.map(({make}) =>
      jsigs.sign({...docs.vc2}, options(make(key.signer())))));
    fixtures.push({options, signed});
  }
  for(const {make, imports} of pairs) {
    const suite = make();
    for(const {options, signed} of fixtures) {
      for(const input of signed) {
        const original = subtle.importKey;
        let count = 0;
        try {
          subtle.importKey = function(...args) {
            ++count;
            return original.apply(this, args);
          };
          const result = await jsigs.verify(input, options(suite));
          assert.equal(result.verified, true);
          assert.equal(count, imports);
        } finally {
          delete subtle.importKey;
          assert.equal(subtle.importKey, original);
        }
        const changed = {...input, id: 'urn:changed'};
        assert.equal((await jsigs.verify(changed, options(suite))).verified, false);
      }
    }
    const rotated = await jsigs.verify(fixtures[0].signed[0],
      fixtures[2].options(suite));
    assert.equal(rotated.verified, false);
    await Promise.all(fixtures.map(async ({options, signed}) => {
      const result = await jsigs.verify(signed[0], options(suite));
      assert.equal(result.verified, true);
    }));
    console.log('Passed with', imports, 'imports per verification');
  }
}

main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
