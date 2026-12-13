# RDFC signing and verification

The two suites registered by OpenCred use different paths. EdDSA uses
DataIntegrityProof.createVerifyData. ECDSA overrides it to select SHA-256
for P-256 and SHA-384 for P-384. The earlier isolated proof-data benchmark
did not measure that override or actual signature verification.

## Switching the processor

The harness changes only the cryptosuite's JSON-LD toRDF function, from its
installed jsonld 9.0.0 to the optimized processor at 7874dfe. Four processes
ran on Apple M3 with Node 26.15.0. Each process used the complete signing
and verification APIs of jsonld-signatures 11.6.0, a local Multikey and
DID controller loader, and an assertion proof purpose.

| Suite and curve | Sign µs, installed → optimized | Sign speedup | Verify µs, installed → optimized | Verify speedup |
| --- | ---: | ---: | ---: | ---: |
| ecdsa-rdfc-2019 P-256 | 372.09 → 89.01 | 4.22× | 476.49 → 185.98 | 2.60× |
| ecdsa-rdfc-2019 P-384 | 788.75 → 502.84 | 1.57× | 828.89 → 539.05 | 1.54× |
| eddsa-rdfc-2022 Ed25519 | 394.77 → 108.25 | 3.66× | 412.97 → 129.19 | 3.18× |

[Processor comparison samples](results/rdfc.json). Both processors produced
matching proof and document RDF datasets. Each verified signatures made
by both processors and rejected a changed credential ID. This is a
single-suite proof benchmark. It excludes OpenCred's HTTP handling,
presentation processing, status checks and remote DID resolution.

## Reusing a verifier within one proof

ECDSA imports the verification method in its proof-data builder to choose
the digest, then imports it again in createVerifier for signature verification.
Constructing one verifier separately took 47.3 µs on P-256, 54.4 µs on P-384
and 1.9 µs on Ed25519 in the processor comparison.

The [experimental patch](experiments/verifier.patch) supplies a callback to
the custom proof-data builder. It retains the verifier only for that invocation
of verifyProof. No verifier is shared across requests. Untimed WebCrypto
counters observed two importKey calls per ECDSA verification before and
one after. Both versions verified the same signed inputs and rejected
altered copies. All 63 Node tests across the three packages passed on the
original and experimental implementations.

| Curve | Original µs | Experiment µs | Median time reduction | Range |
| --- | ---: | ---: | ---: | ---: |
| P-256 | 178.68 | 140.59 | 21.21% | 19.02–22.23% |
| P-384 | 522.55 | 470.96 | 10.05% | 9.60–10.35% |
| Ed25519 control | 117.25 | 117.98 | −0.36% | −2.08–0.80% |

[Verifier comparison samples](results/rdfc-reuse.json). This separate run
holds the optimized processor fixed. The prototype changes two packages
and adds an optional verifier argument. Review the API and how callers
supply a verifier before proposing it upstream. The library forks are unchanged.

## Reproduction

Use sibling checkouts of data-integrity (5449835), ecdsa-rdfc-2019-cryptosuite
(015dac0), eddsa-rdfc-2022-cryptosuite (2610594) and the optimized jsonld.js
processor. The three library trees match releases 2.5.0, 1.3.0 and 1.3.0
respectively. Install dependencies in each checkout. The runs used
ecdsa-multikey 1.8.0, ed25519-multikey 1.3.1 and rdf-canonize 5.0.0.

Run each comparison in four fresh processes, alternating forward and
reverse. Each invocation writes one JSON object to stdout. The saved
files each contain an array of four such objects. Run the summary command
to read those saved files.

```sh
node rdfc.js ../jsonld.js_save forward
node rdfc.js ../jsonld.js_save reverse
experiment=$(sh experiments/verifier-copy.sh)
node rdfc.js ../jsonld.js_save forward "$experiment"
node rdfc.js ../jsonld.js_save reverse "$experiment"
node rdfc-summary.js rdfc rdfc-reuse
```

The harness generates a key per curve per process and reuses suite instances.
It alternates jobs within a process. Each case has five warm-up batches,
then seven batches of ten operations for the processor comparison or nine
batches of twenty for the reuse experiment. Verifier setup uses nine batches
of forty calls. Each run averages the six VC 2.0 credential medians.
Reported times and ratios are separate medians across runs.

## Can the ECDSA suite avoid the second import by itself?

Two experimental changes to the ECDSA suite leave DataIntegrityProof
unchanged. They use the same six credentials, optimized processor, four
processes and paired verification setup as the verifier experiment. Each
curve uses one repeated public key per process. The percentages below
are medians of the four within-run reductions, each against its own control.

| Approach | P-256 | P-384 | Ed25519 control |
| --- | ---: | ---: | ---: |
| [Read the Multikey header](results/rdfc-header.json) | 20.33% | 9.62% | 0.90% |
| [Remember the last imported curve](results/rdfc-curve.json) | 20.90% | 9.84% | 0.29% |
| [Reuse a verifier within a proof](results/rdfc-reuse.json) | 21.21% | 10.05% | −0.36% |

**Recommendation.** Prefer per-proof reuse when changing both libraries is
feasible. It also eliminates the duplicate import on first use and on key
rotation. It requires no state shared between requests. The existing patch
is a prototype and its optional verifier argument needs API review.

The [header experiment](experiments/header.patch) uses the installed
base58-universal dependency to recognize compressed Multikeys. A simulated
WebCrypto import failure caused zero canonicalizations on the original
suite and two with the header shortcut. Both rejected verification, but
the standalone proof-data builder no longer imports the key in that case.
The changed validation order rules this out as a drop-in replacement.

The [last-curve experiment](experiments/curve.patch) remembers the encoded
public key and curve of the last eligible import per DataIntegrityProof
instance. It never caches the verifier. It requires the standard string
Multikey context and public-only representation. A fresh instance, a
different key or an ineligible representation still takes the normal path.
A warm hit still imports the key for signature verification. As a result,
the measured improvement depends on request ordering. A warm hit also
defers any new runtime import error until after canonicalization.

Both experiments passed the 20 ECDSA Node tests. Returning fresh public
key objects with the same identifier for keys A, A, B, A, C, C gave
2, 1, 2, 2, 2, 1 imports in the last-curve experiment. Two wrong-key
checks were rejected and all 36 concurrent valid proofs passed using one
suite instance. The import-order check runs with fresh suite instances.
The scripts below create temporary copies of the libraries and share
installed dependencies. Repeat each timing command with forward and
reverse order twice each to reproduce four runs.

```sh
header=$(sh experiments/verifier-copy.sh header)
curve=$(sh experiments/verifier-copy.sh curve)
node experiments/import-order.js .. "$header" "$curve"
node experiments/curve-check.js "$curve"
node rdfc.js ../jsonld.js_save forward "$header" header
node rdfc.js ../jsonld.js_save forward "$curve" curve
node rdfc-summary.js rdfc-header rdfc-curve rdfc-reuse
```
