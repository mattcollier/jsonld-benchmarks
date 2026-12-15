'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const release = require('base58-universal');
const revised = require('../base58-universal/lib/index.js');
const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
async function load(repo, ref, file) {
  const source = execFileSync('git', ['-C', '../' + repo, 'show', ref + ':' + file]);
  return import('data:text/javascript;base64,' + source.toString('base64'));
}
async function run() {
  const previous = await load('base58-universal', 'cc985ee', 'lib/index.js');
  const baseX = (await load('base-x', '37bf51a', 'src/esm/index.js')).default(alphabet);
  const codecs = {release, previous, baseX, revised};
  let seed = 42;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 24;
  }
  for(const length of [4, 34, 64, 256]) {
    const data = Array.from({length: 128}, () =>
      Uint8Array.from({length}, random));
    const text = data.map(x => release.encode(x));
    for(const codec of Object.values(codecs)) {
      data.forEach((x, i) => {
        assert.equal(codec.encode(x), text[i]);
        assert.deepEqual(codec.decode(text[i]), x);
      });
    }
    for(const op of ['encode', 'decode']) {
      const inputs = op === 'encode' ? data : text;
      const order = Object.keys(codecs);
      const samples = Object.fromEntries(order.map(k => [k, []]));
      const count = length === 256 ? 256 : 4096;
      for(let batch = 0; batch < 24; ++batch) {
        for(const name of order) {
          const fn = codecs[name][op];
          let sum = 0;
          const start = performance.now();
          for(let i = 0; i < count; ++i) {
            sum += fn(inputs[i % 128]).length;
          }
          const us = (performance.now() - start) * 1000 / count;
          assert.ok(sum > 0);
          if(batch >= 8) samples[name].push(us);
        }
        order.push(order.shift());
      }
      const medians = Object.fromEntries(order.map(name => {
        const sorted = [...samples[name]].sort((a, b) => a - b);
        return [name, (sorted[7] + sorted[8]) / 2];
      }));
      console.log(JSON.stringify({node: process.version, length, op, medians, samples}));
    }
  }
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
