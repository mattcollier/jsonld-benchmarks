# Base58 conversion in Ed25519Signature2020

The loader-based verification path decoded a 34-byte multicodec key twice,
encoded it once and decoded a 64-byte signature once. Signing encoded a
64-byte signature once. The harness checks these counts outside timed batches.

The [experimental codec](experiments/base58.mjs) processes three bytes
and four Bitcoin Base58 digits at a time. The largest intermediate value
is below `256^3 × 58^4`, which fits in 48 bits. Grouping reduces the
number of carry operations. Conversion remains quadratic for long inputs.
The code targets the public interface of base58-universal 2.0.0 only.

## Results

| Operation | Released µs | Prototype µs | Speedup |
| --- | ---: | ---: | ---: |
| Encode 34 bytes | 1.907 | 1.074 | 1.78× |
| Decode 34 bytes | 1.121 | 0.316 | 3.54× |
| Encode 64 bytes | 6.563 | 2.297 | 2.86× |
| Decode 64 bytes | 3.414 | 0.665 | 5.14× |

| Stack and operation | Original µs | Prototype µs | Median time reduction | Range |
| --- | ---: | ---: | ---: | ---: |
| Released sign | 431.48 | 420.35 | 2.33% | −1.15 to 3.30% |
| Released verify | 454.64 | 445.21 | 1.84% | 0.46 to 5.29% |
| Optimized sign | 107.87 | 101.33 | 4.70% | 3.02 to 7.68% |
| Optimized verify | 131.73 | 125.89 | 3.62% | 1.78 to 4.82% |

The four verification conversions together suggest about 5.2 µs of
savings from the standalone measurements. Full verification improved in
all eight comparisons, though the size of the improvement varied. One
released-stack signing run regressed. Treat the percentages as local
estimates, particularly for the released stack.

## Reproduction

Use Node 26.15.0 with the benchmark dependencies installed and sibling
checkouts of jsonld.js at `b40a39e` and jsonld-signatures at `ce418f0`.
The released pair is jsonld 9.0.0 and jsonld-signatures 11.6.0.
The original machine was an Apple M3.

```sh
node base58-check.js > results/base58-micro.jsonl
sh base58-run.sh > results/base58.jsonl
node base58-summary.js
```

The [standalone check](base58-check.js) compares 10,000 deterministic
byte inputs, including leading zeros, wrapped output and round trips.
Additional checks include whitespace-only strings, invalid digits, Unicode,
long runs and invalid argument types. Each [microbenchmark](results/base58-micro.jsonl)
uses 128 inputs, 4,096 operations per batch, five warm-ups and eleven
measured batches per implementation. The table uses median batch times.

The [integration harness](base58.js) swaps both codec functions in memory
with live module bindings. It checks identical signed credentials, successful
verification and rejection of altered documents. It uses seven credentials,
one deterministic did:key issuer, local resolution and a fresh suite per call.
Each process alternates order over five warm-up and eleven measured batches
of 30 calls per variant and fixture. Process times average the seven fixture
medians. Times and paired percentage reductions are summarized separately
across four processes per stack, reversing initial order on alternating runs.
See [raw integration samples](results/base58.jsonl). Browser performance
and other cryptosuites were not measured.

## Comparison with bs58 6.0.0

The sibling bs58 checkout at `d98ce96` delegates to base-x 5.0.1.
The [comparison](bs58-compare.mjs) uses the same valid inputs for all
three implementations. Values below are median conversion times on Node
26.15.0 and bs58 time divided by prototype time across three runtimes.

| Input | base58-universal 2.0.0 µs | bs58 µs | Grouped µs | Node 22 speedup | Node 24 | Node 26 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Encode 34 bytes | 1.972 | 2.168 | 1.144 | 1.91× | 1.96× | 1.89× |
| Decode 34 bytes | 1.099 | 1.422 | 0.254 | 5.44× | 6.02× | 5.60× |
| Encode 64 bytes | 6.704 | 7.432 | 2.358 | 3.05× | 3.10× | 3.15× |
| Decode 64 bytes | 3.506 | 4.845 | 0.587 | 8.15× | 9.17× | 8.25× |

Run `node bs58-compare.mjs` with the sibling fork's dependencies installed.
[Raw samples](results/bs58-compare.jsonl) include one process per Node
version, rotating the three codecs over six warm-up and fifteen measured
batches of 4,096 calls with 128 inputs per size. All three agree on 14 valid
upstream fixtures and 10,000 deterministic inputs. Only bs58 is checked
against its invalid fixtures. Its strict decode, decodeUnsafe and accepted
input types would need separate handling in a compatible implementation.
The prototype specializes the alphabet and radix. The timings do not
establish the speed of a generalized base-x implementation.
