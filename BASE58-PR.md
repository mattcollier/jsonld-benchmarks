# Grouped Base58 conversion compared with base58-universal 2.0.0

The [proposed implementation](https://github.com/mattcollier/base58-universal/commit/cc985ee4cda2e3caea2ffca9d4253f55ea42bcbc)
processes three bytes and four Base58 digits at a time. These measurements
compare the exact proposed codec with the installed release on an Apple M3.

| Operation | 2.0.0 µs (Node 26) | Proposed µs (Node 26) | Node 22 speedup | Node 24 | Node 26 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Encode 34 bytes | 1.953 | 1.105 | 1.82× | 1.88× | 1.77× |
| Decode 34 bytes | 1.146 | 0.321 | 3.59× | 3.64× | 3.57× |
| Encode 64 bytes | 6.588 | 2.313 | 2.97× | 2.99× | 2.85× |
| Decode 64 bytes | 3.577 | 0.700 | 5.18× | 5.45× | 5.11× |

The sizes represent a multicodec-prefixed Ed25519 public key and a signature.
Each process tests 10,000 deterministic inputs against the released encoder
and checks decoding, including line wrapping. It also compares handling of
whitespace, invalid characters and long inputs. The [harness](base58-check.js)
cycles through 128 generated inputs per size, alternating order across five
warm-up and eleven timed batches of 4,096 calls per implementation. Speedup
is the ratio of median batch times. These are local codec measurements,
not timings for complete signature verification or browser workloads.

## Reproduce

With dependencies installed, check out the proposed commit in a sibling
base58-universal directory. Run the first command once per Node version.
The second summarizes all three sets of [raw samples](results/).

```sh
BASE58_PR="$PWD/../base58-universal/lib/index.js" node base58-check.js > "results/base58-pr-$(node -p 'process.versions.node').jsonl"
node base58-pr-summary.js
```

- [Node 22.24.0](results/base58-pr-22.24.0.jsonl)
- [Node 24.24.0](results/base58-pr-24.24.0.jsonl)
- [Node 26.15.0](results/base58-pr-26.15.0.jsonl)
