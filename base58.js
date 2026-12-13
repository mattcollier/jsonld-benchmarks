'use strict';

const assert = require('node:assert/strict');
const {registerHooks} = require('node:module');
const {pathToFileURL} = require('node:url');
const switchUrl = pathToFileURL(require.resolve('./experiments/base58-switch.mjs')).href;
const {select} = require('./experiments/base58-switch.mjs');

registerHooks({
  resolve(id, context, next) {
    if(id === 'base58-universal' && context.parentURL !== switchUrl) {
      return next(switchUrl, context);
    }
    return next(id, context);
  }
});

module.exports = async ({Suite, jsigs, credentials, docs, documentLoader}) => {
  const {generate} = require('@digitalbazaar/ed25519-multikey');
  const key = await generate({seed: new Uint8Array(32).fill(42)});
  key.controller = 'did:key:' + key.publicKeyMultibase;
  key.id = key.controller + '#' + key.publicKeyMultibase;
  const signer = key.signer();
  const opts = signer => ({
    suite: new Suite({signer, date: '2025-01-01T00:00:00Z'}),
    purpose: new jsigs.purposes.AssertionProofPurpose(), documentLoader
  });
  const reverse = process.env.REVERSE === '1';
  const rows = [];
  for(const [id, name] of Object.entries(credentials)) {
    select('original');
    const sign = () => jsigs.sign({...docs[id]}, opts(signer));
    const signed = await sign();
    const verify = () => jsigs.verify(signed, opts());
    for(const mode of ['original', 'candidate']) {
      select(mode);
      assert.deepEqual(await sign(), signed);
      assert.ok((await verify()).verified);
      assert.equal((await jsigs.verify({...signed, id: signed.id + '-changed'},
        opts())).verified, false);
    }
    for(const [op, job] of Object.entries({sign, verify})) {
      const counts = [];
      select('original', counts);
      await job();
      assert.ok(counts.some(([action, length]) =>
        action === (op === 'sign' ? 'encode' : 'decode') && length === 64));
      const samples = {original: [], candidate: []};
      const order = Object.keys(samples);
      if(reverse) {
        order.reverse();
      }
      for(let batch = 0; batch < 16; ++batch) {
        for(const mode of order) {
          select(mode);
          let result;
          const start = performance.now();
          for(let i = 0; i < 30; ++i) {
            result = await job();
          }
          const us = (performance.now() - start) * 1000 / 30;
          if(op === 'sign') {
            assert.deepEqual(result, signed);
          } else {
            assert.ok(result.verified);
          }
          if(batch >= 5) {
            samples[mode].push(us);
          }
        }
        order.reverse();
      }
      rows.push({name, op, counts, samples});
    }
  }
  return {node: process.version, cpu: require('node:os').cpus()[0].model,
    config: process.env.CONFIG, reverse, rows};
};

if(require.main === module) {
  require('./signatures');
}
