# Base58 conversion after the base-x improvements

The [revised encoder](https://github.com/mattcollier/base58-universal/commit/06553d9a1d1630560a3651133e3fe6ee53181eb5)
prepends digits directly and uses one unsigned word for up to four
significant bytes when wrapping is off. Both directions compute the
first group boundary once. The table compares base58-universal 2.0.0,
the original PR (cc985ee), [base-x](https://github.com/mattcollier/base-x/commit/37bf51a39c2fcd74192eeb952dc762bfa24a909b)
with the Bitcoin alphabet, and the revised PR in the same process.

For 34 and 64 bytes the revised encoder took 33–40% less time than the
original PR. Decoder changes were small. Four-byte encoding still took
about 0.020 µs longer than 2.0.0 on Node 26. The comparison covers valid
unwrapped inputs. The packages have different whitespace and error behavior.

## Median microseconds per call

| Node | Bytes | Operation | 2.0.0 | Original PR | base-x | Revised PR | Speedup vs 2.0.0 |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| v22.24.0 | 4 | encode | 0.093 | 0.158 | 0.096 | 0.094 | 0.99× |
| v22.24.0 | 4 | decode | 0.140 | 0.077 | 0.060 | 0.078 | 1.80× |
| v22.24.0 | 34 | encode | 2.089 | 1.142 | 0.733 | 0.737 | 2.84× |
| v22.24.0 | 34 | decode | 1.193 | 0.265 | 0.234 | 0.260 | 4.60× |
| v22.24.0 | 64 | encode | 7.250 | 2.441 | 1.707 | 1.627 | 4.46× |
| v22.24.0 | 64 | decode | 3.774 | 0.629 | 0.577 | 0.613 | 6.16× |
| v22.24.0 | 256 | encode | 113.386 | 18.091 | 15.017 | 13.908 | 8.15× |
| v22.24.0 | 256 | decode | 53.962 | 8.080 | 7.529 | 7.695 | 7.01× |
| v24.24.0 | 4 | encode | 0.087 | 0.146 | 0.092 | 0.092 | 0.94× |
| v24.24.0 | 4 | decode | 0.128 | 0.073 | 0.058 | 0.075 | 1.70× |
| v24.24.0 | 34 | encode | 2.056 | 1.103 | 0.730 | 0.693 | 2.97× |
| v24.24.0 | 34 | decode | 1.091 | 0.223 | 0.202 | 0.216 | 5.05× |
| v24.24.0 | 64 | encode | 7.391 | 2.470 | 1.662 | 1.555 | 4.75× |
| v24.24.0 | 64 | decode | 3.671 | 0.563 | 0.530 | 0.541 | 6.79× |
| v24.24.0 | 256 | encode | 113.826 | 17.707 | 15.066 | 13.542 | 8.41× |
| v24.24.0 | 256 | decode | 50.364 | 6.938 | 6.649 | 6.749 | 7.46× |
| v26.15.0 | 4 | encode | 0.090 | 0.144 | 0.111 | 0.110 | 0.82× |
| v26.15.0 | 4 | decode | 0.124 | 0.074 | 0.057 | 0.076 | 1.63× |
| v26.15.0 | 34 | encode | 1.917 | 1.093 | 0.685 | 0.659 | 2.91× |
| v26.15.0 | 34 | decode | 1.051 | 0.229 | 0.207 | 0.227 | 4.63× |
| v26.15.0 | 64 | encode | 6.506 | 2.321 | 1.544 | 1.437 | 4.53× |
| v26.15.0 | 64 | decode | 3.413 | 0.550 | 0.524 | 0.536 | 6.36× |
| v26.15.0 | 256 | encode | 102.077 | 17.652 | 14.767 | 13.475 | 7.58× |
| v26.15.0 | 256 | decode | 49.083 | 7.025 | 7.091 | 6.992 | 7.02× |

The [comparison script](base58-followup.js) rotates the four implementations
through all positions over eight warm-up batches and 16 measured batches.
Each batch cycles through 128 deterministic inputs for 4,096 calls
(256 calls for 256-byte inputs). See the [raw samples](results/) for each
runtime. Differences of a few percent may reflect timing variation.

With dependencies installed, use sibling clones of mattcollier/base-x
containing 37bf51a and mattcollier/base58-universal checked out at 06553d9
with cc985ee in its history. Repeat on each runtime.

```sh
node base58-followup.js
BASE58_PR="$PWD/../base58-universal/lib/index.js" node base58-check.js
```

The second command separately checks 10,000 deterministic inputs against
the release, including wrapped output and decoding. All three runtimes passed.

## Original measurements at cc985ee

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

### Reproduce the original measurements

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
