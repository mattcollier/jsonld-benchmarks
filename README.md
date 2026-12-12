# JSON-LD conversion and signature benchmarks

Compare two jsonld.js builds on scoped contexts, credential conversion and
Ed25519Signature2020 verification. Use Node.js 22.12+ and npm. No jsonld.js checkout is required.

```sh
npm install
npm run benchmark
```

Run only one group with `npm run benchmark:scoped`, `npm run benchmark:rdf`
or `npm run benchmark:verify`. Run `npm run report` to repeat all tests and
refresh the tables, SVG charts and raw measurements in this repository.

<!-- report -->
## Run report

2026-12-12 UTC · Node.js v26.15.0 · Apple M3 · darwin arm64

Reference `7a93609` → candidate `51423c4`.

Across seven credentials, conversion took **69.8% less time** and verification took **57.2% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1046.13 | 316.24 | 69.8% | 3.31× |
| Signature verification | 3098.83 | 1325.34 | 57.2% | 2.34× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 127.48 | 42.05 | 67.0% | 3.03× |
| Alumni (VC 2.0) | 66.75 | 28.39 | 57.5% | 2.35× |
| Status list | 96.58 | 31.92 | 67.0% | 3.03× |
| Open Badge | 446.65 | 105.38 | 76.4% | 4.24× |
| Citizenship | 97.40 | 31.01 | 68.2% | 3.14× |
| Permanent resident | 102.60 | 33.62 | 67.2% | 3.05× |
| European learning | 108.67 | 43.87 | 59.6% | 2.48× |
| Data integrity proof | 132.16 | 37.71 | 71.5% | 3.51× |
| DID | 7.95 | 8.03 | -1.0% | 0.99× |

The standalone proof and DID document are controls excluded from both totals.

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 394.11 | 191.09 | 51.5% | 2.06× |
| Alumni (VC 2.0) | 318.91 | 164.63 | 48.4% | 1.94× |
| Status list | 358.72 | 182.09 | 49.2% | 1.97× |
| Open Badge | 859.00 | 248.32 | 71.1% | 3.46× |
| Citizenship | 393.45 | 175.33 | 55.4% | 2.24× |
| Permanent resident | 377.07 | 182.30 | 51.7% | 2.07× |
| European learning | 397.58 | 181.58 | 54.3% | 2.19× |

### Scoped contexts

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 19.12 | 18.09 | 5.4% | 1.06× |
| 100 terms / 0 scoped | 23.55 | 23.94 | -1.6% | 0.98× |
| 100 terms / 1 scoped | 65.21 | 34.16 | 47.6% | 1.91× |
| 100 terms / 10 scoped | 370.83 | 68.38 | 81.6% | 5.42× |
| 500 terms / 10 scoped | 1690.04 | 218.50 | 87.1% | 7.73× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Versions

npm installs two GitHub snapshots side by side in `node_modules`.
Both report version `9.0.1-0`, so the URLs in `package.json` pin the commits.

| Package | Revision | Result |
| --- | --- | --- |
| jsonld-candidate | mattcollier/jsonld.js performance branch at 51423c4 | candidateUs |
| jsonld-reference | digitalbazaar/jsonld.js main at 7a93609 | referenceUs |

To benchmark a newer commit, replace the corresponding SHA in
`package.json` and rerun `npm install`. Branch updates do not change the pins.

## Expansion microbenchmarks

Run `npm run benchmark:expand` separately from the report. With no arguments
it compares the installed snapshots. To compare two local checkouts, run
`npm run benchmark:expand -- ../jsonld.js ../jsonld-main` (candidate first).

The first six cases measure `expand()` with warm contexts and 10 calls per
batch. Flat, full IRI, compact IRI and nested inputs have 100 nodes with
10 properties each. Wide uses 10 nodes with 100 properties each. Single
node uses 200 properties. The four cold cases define 250 terms and use
one of them, creating a fresh context resolver and cache for each of 40
calls per batch. All cases compare expanded output after each batch.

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
