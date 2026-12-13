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
