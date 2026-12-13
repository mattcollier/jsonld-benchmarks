import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as original from 'base58-universal';
import * as grouped from './experiments/base58.mjs';
import bs58 from '../bs58/src/esm/index.js';

const require = createRequire(import.meta.url);
const fixtures = require('../bs58/test/fixtures.json');
const codecs = {original, bs58, grouped};
let seed = 42;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed >>> 24;
}
function check(data, text) {
  for(const codec of Object.values(codecs)) {
    assert.equal(codec.encode(data), text);
    assert.deepEqual(codec.decode(text), data);
  }
}
for(const {hex, string} of fixtures.valid) {
  check(new Uint8Array(Buffer.from(hex, 'hex')), string);
}
for(const {string} of fixtures.invalid) {
  assert.throws(() => bs58.decode(string), /Non-base58 character/);
  assert.equal(bs58.decodeUnsafe(string), undefined);
}
for(let i = 0; i < 10000; ++i) {
  const data = Uint8Array.from({length: random() % 100}, random);
  data.fill(0, 0, random() % 9);
  check(data, bs58.encode(data));
}
const rows = [];
for(const length of [34, 64]) {
  const data = Array.from({length: 128}, () =>
    Uint8Array.from({length}, random));
  for(const op of ['encode', 'decode']) {
    const inputs = op === 'encode' ? data : data.map(x => original.encode(x));
    const samples = {original: [], bs58: [], grouped: []};
    const order = Object.keys(codecs);
    for(let batch = 0; batch < 21; ++batch) {
      for(const name of order) {
        const fn = codecs[name][op];
        let sum = 0;
        const start = performance.now();
        for(let k = 0; k < 4096; ++k) {
          sum += fn(inputs[k % 128]).length;
        }
        const us = (performance.now() - start) * 1000 / 4096;
        assert.ok(sum > 0);
        if(batch >= 6) {
          samples[name].push(us);
        }
      }
      order.push(order.shift());
    }
    const median = Object.fromEntries(order.map(name =>
      [name, [...samples[name]].sort((a, b) => a - b)[7]]));
    rows.push({length, op, median, samples});
  }
}
console.log(JSON.stringify({node: process.version,
  bs58: require('../bs58/package.json').version,
  baseX: require('../bs58/node_modules/base-x/package.json').version, rows}));
