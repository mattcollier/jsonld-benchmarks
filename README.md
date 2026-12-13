# Shallow active-context cloning in jsonld.js

This branch measures the [two changes to `lib/context.js`](https://github.com/mattcollier/jsonld.js/compare/7a93609e475edeebef372ba17ae8e3508b4a324f...cddb625deb96ea599e10073f9c8f15907b6c6929)
on `perf/shallow-context-clone`. The candidate ends at `cddb625` and excludes
later optimizations.

## What changed

A type-scoped context can redefine a single term while inheriting hundreds.
The reference recursively copies the inherited definitions and the chain
of previous contexts each time it clones an active context.

- **Inherited definitions.** The child gets a new `Map` containing the same
  definition objects. Redefining a term replaces the entry in the child's
  map. Protected-term flags are still copied separately.
- **Previous context.** The child retains a reference to the previous
  context. The existing revert path clones that context before returning it.

The [scoped-context cases](#scoped-contexts) hold the graph at ten nodes.
Compare the three 100-term rows to see how the benefit changes as more
nodes activate a scope. The zero-scope rows measure the cost when ordinary
node processing dominates. The [credential](#json-ld-to-rdf) and
[verification](#ed25519signature2020-verification) cases show how the same
change affects complete operations.

## Reproduce this comparison

Use Node.js 22.12+ and npm. Both jsonld.js revisions install side by side.

```sh
git clone --branch perf/shallow-context-clone --single-branch https://github.com/mattcollier/jsonld-benchmarks.git
cd jsonld-benchmarks
npm install
npm run benchmark
```

Run only one group with `npm run benchmark:scoped`, `npm run benchmark:rdf`
or `npm run benchmark:verify`. Run `npm run report` to repeat all tests and
refresh the tables, SVG charts and raw measurements in this repository.

<!-- report -->
## Run report

2026-12-13 UTC · Node.js v26.15.0 · Apple M3 · darwin arm64

Reference `7a93609` → candidate `cddb625`.

Across seven credentials, conversion took **65.6% less time** and verification took **53.1% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1036.45 | 356.61 | 65.6% | 2.91× |
| Signature verification | 3075.63 | 1441.24 | 53.1% | 2.13× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 129.79 | 40.92 | 68.5% | 3.17× |
| Alumni (VC 2.0) | 64.29 | 29.42 | 54.2% | 2.19× |
| Status list | 96.08 | 36.80 | 61.7% | 2.61× |
| Open Badge | 440.38 | 126.56 | 71.3% | 3.48× |
| Citizenship | 101.33 | 36.89 | 63.6% | 2.75× |
| Permanent resident | 103.06 | 45.50 | 55.9% | 2.27× |
| European learning | 101.53 | 40.52 | 60.1% | 2.51× |
| Data integrity proof | 124.10 | 39.14 | 68.5% | 3.17× |
| DID | 6.68 | 6.61 | 1.1% | 1.01× |

The standalone proof and DID document are controls excluded from both totals.

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 402.13 | 200.82 | 50.1% | 2.00× |
| Alumni (VC 2.0) | 319.72 | 176.13 | 44.9% | 1.82× |
| Status list | 368.93 | 178.60 | 51.6% | 2.07× |
| Open Badge | 841.55 | 314.28 | 62.7% | 2.68× |
| Citizenship | 389.81 | 178.86 | 54.1% | 2.18× |
| Permanent resident | 391.54 | 188.12 | 52.0% | 2.08× |
| European learning | 361.95 | 204.44 | 43.5% | 1.77× |

### Scoped contexts

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.43 | 17.84 | -2.3% | 0.98× |
| 100 terms / 0 scoped | 23.36 | 23.60 | -1.0% | 0.99× |
| 100 terms / 1 scoped | 67.56 | 38.54 | 43.0% | 1.75× |
| 100 terms / 10 scoped | 369.85 | 102.17 | 72.4% | 3.62× |
| 500 terms / 10 scoped | 1666.87 | 385.83 | 76.9% | 4.32× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Versions

npm installs two GitHub snapshots side by side in `node_modules`.
Both report version `9.0.1-0`, so the URLs in `package.json` pin the commits.

| Package | Revision | Result |
| --- | --- | --- |
| jsonld-candidate | mattcollier/jsonld.js at cddb625 | candidateUs |
| jsonld-reference | digitalbazaar/jsonld.js main at 7a93609 | referenceUs |

To benchmark a newer commit, replace the corresponding SHA in
`package.json` and rerun `npm install`. Branch updates do not change the pins.

## Local development

Passing paths overrides the installed packages. Use one path to time a
single checkout or two to compare candidate and reference, in that order.
Each checkout needs its own dependencies installed.

```sh
node scoped-contexts.js ../jsonld.js
node scoped-contexts.js ../jsonld.js ../jsonld-main
```

## Method

- Each build runs in the same Node.js process. The runner alternates the
  execution order each batch, discards five warm-up batches and reports
  the median batch mean in microseconds per operation. Raw sample arrays
  are ordered candidate first, reference second.
- RDF conversion uses 11 measured batches of 80 calls each (20 for the
  500-term case). Each synthetic graph has ten nodes. The runner checks
  quad counts for synthetic graphs and deep-compares the last dataset
  in every batch against the reference for all conversion workloads.
- Verification uses seven measured batches of 30 calls. The reference
  signs each credential once outside the timer with a generated did:key.
  Both builds must reject a changed credential ID and verify every original.
  Each call creates a fresh suite and assertion purpose. The runner directs
  the signature library's document and proof conversion calls to the
  selected build while keeping canonicalization, key resolution and
  cryptography fixed. Checks include proof verification and proof purpose.
  Issuer trust and revocation checks are outside the benchmark.
- [Fixtures](fixtures/credentials.json) are illustrative documents. The
  citizenship, resident and learning examples use small inline vocabularies.
  The [Open Badges context](fixtures/ob.json) is a local snapshot of
  [3.0.3](https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json).
  Contexts and keys resolve locally. Results reflect warm caches on one
  machine and exclude network latency.
- Time reduction is `100 × (1 − candidate / reference)`. Speedup is
  `reference / candidate`. Calculations use unrounded medians.
