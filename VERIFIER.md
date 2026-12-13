# Reuse the ECDSA verifier within a single proof

With released jsonld 9.0.0, removing one duplicate public-key import reduced
median verification time by **7.94% on P-256** and **6.87% on P-384**.
The implementation caches no keys across proofs. WebCrypto import counts
fell from two to one only when both packages were updated.

| JSON-LD processor | Curve | Released µs | Proposed µs | Median time reduction | Range |
| --- | --- | ---: | ---: | ---: | ---: |
| 9.0.0 | P-256 | 470.40 | 433.32 | 7.94% | 6.60–8.51% |
| 9.0.0 | P-384 | 838.71 | 782.33 | 6.87% | 6.62–7.06% |
| 9.0.0 | Ed25519 control | 412.43 | 415.56 | −1.13% | −2.16–1.33% |
| 7874dfe | P-256 | 181.77 | 144.58 | 20.65% | 19.73–21.68% |
| 7874dfe | P-384 | 532.96 | 478.92 | 9.96% | 9.63–10.35% |
| 7874dfe | Ed25519 control | 120.59 | 120.50 | 0.24% | −0.06–0.92% |

[Released processor samples](results/verifier-installed.json) ·
[Experimental processor samples](results/verifier-optimized.json)

The second comparison replaces only toRDF with the implementation from
[7874dfe](https://github.com/mattcollier/jsonld.js/commit/7874dfe37738112bc8d2aeb6ad522932c9cd6c0a).
The smaller total time makes the avoided import a larger fraction of the
work. Neither comparison measures HTTP latency or concurrent throughput.

## Implementation and compatibility

The two proposed changes are [data-integrity 2497147](https://github.com/mattcollier/data-integrity/commit/2497147ff623548f4ada67838e0af15b505790aa)
and [ecdsa-rdfc-2019-cryptosuite 0c8b1c0](https://github.com/mattcollier/ecdsa-rdfc-2019-cryptosuite/commit/0c8b1c0ba2921e3506d50d3ede1cab3c5a4d25dc).
The optional getVerifier callback shares one pending creation within verifyProof.
A module-local symbol passes that result to verifySignature. A public
verifier option is not accepted. The ECDSA suite falls back to its own
createVerifier if the callback is absent.

| Data Integrity | ECDSA suite | Imports per proof | Cross-verification |
| --- | --- | ---: | --- |
| 2.5.0 | 1.3.0 | 2 | Passed |
| 2.5.0 | Proposed | 2 | Passed |
| Proposed | 1.3.0 | 2 | Passed |
| Proposed | Proposed | 1 | Passed |

The [matrix test](verifier-matrix.js) signs with all four combinations
and verifies each result with all four. It covers P-256, P-384, and a
second P-256 key sharing the same identifier. It checks altered documents,
a wrong key and concurrent verification on a shared suite instance.
The Node suites passed 31 Data Integrity, 22 ECDSA and 17 EdDSA tests.
Browser tests were not run.

## Reproduce

Use sibling clones with dependencies installed. Check out the two commits
above, eddsa-rdfc-2022-cryptosuite 2610594, and optionally the optimized
processor. The [baseline script](verifier-baseline.sh) exports the release
trees at 0b468e7 and cdd2f15 and links the same installed dependencies.
The runs used Node 26.15.0 on Apple M3, jsonld-signatures 11.6.0,
rdf-canonize 5.0.0, ecdsa-multikey 1.8.0 and ed25519-multikey 1.3.1.

```sh
baseline=$(sh verifier-baseline.sh)
node verifier-matrix.js "$baseline"
for order in forward reverse forward reverse; do
  node rdfc.js installed "$order" "$baseline" release
done
node rdfc-summary.js verifier-installed verifier-optimized
```

Replace installed with the optimized processor directory to run the second
comparison. Each invocation prints one JSON object. Each saved sample file
contains an array of four such objects. The summary reads the saved files.

The [harness](rdfc.js) verifies six VC 2.0 credentials sequentially with
local Multikey and controller resolution, an assertion proof purpose and
one key per curve per process. It alternates jobs across five warm-up and
nine measured batches of 20 calls. Each process averages the six credential
medians. The table reports medians of the four process times and, separately,
the median paired percentage change. Untimed checks count imports and
confirm rejection of altered inputs. The earlier [prototype results](RDFC.md)
use different code and are retained for comparison.
