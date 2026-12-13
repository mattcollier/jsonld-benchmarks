'use strict';
const assert = require('node:assert/strict');
const old = require('base58-universal');
const fast = require(process.env.BASE58_PR || './experiments/base58.mjs');
let seed = 42;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed >>> 24;
}
for(let i = 0; i < 10000; ++i) {
  const size = i < 256 ? i : random() % 100;
  const data = Uint8Array.from({length: size}, random);
  data.fill(0, 0, random() % 9);
  if(i % 10 === 0) {
    data.fill(i % 20 ? 255 : 0);
  }
  const text = old.encode(data);
  assert.equal(fast.encode(data), text);
  assert.deepEqual(fast.decode(text), data);
  const wrapped = old.encode(data, 17);
  assert.equal(fast.encode(data, 17), wrapped);
  assert.deepEqual(fast.decode(wrapped), data);
}
for(const text of ['', ' ', '\t\n', '111', '1 1', 'a0', 'O', 'I', 'l',
  'z\u0080', 'z😄', 'z'.repeat(1000), '1'.repeat(1000)]) {
  assert.deepEqual(fast.decode(text), old.decode(text));
}
for(const args of [[null], [[]], [new Uint8Array(), '10']]) {
  assert.throws(() => fast.encode(...args), TypeError);
}
assert.throws(() => fast.decode(null), TypeError);
for(const length of [34, 64]) {
  const data = Array.from({length: 128}, () =>
    Uint8Array.from({length}, random));
  const encoded = data.map(x => old.encode(x));
  for(const op of ['encode', 'decode']) {
    const inputs = op === 'encode' ? data : encoded;
    const samples = [[], []];
    for(let b = 0; b < 16; ++b) {
      for(const index of [b % 2, 1 - b % 2]) {
        const fn = [old, fast][index][op];
        let sum = 0;
        const start = performance.now();
        for(let i = 0; i < 4096; ++i) {
          sum += fn(inputs[i % 128]).length;
        }
        const us = (performance.now() - start) * 1000 / 4096;
        assert.ok(sum > 0);
        if(b >= 5) {
          samples[index].push(us);
        }
      }
    }
    console.log(JSON.stringify({length, op, samples}));
  }
}
