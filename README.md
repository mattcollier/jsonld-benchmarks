# JSON-LD expansion, RDF conversion and signature benchmarks

This suite compares two jsonld.js builds across 31 workloads. It measures
property expansion, scoped contexts, credential conversion and
Ed25519Signature2020 verification. Each workload checks correctness as it runs.

The latest optimization work reuses type scopes across siblings, shares
read-only term tables when leaving a scope, and avoids sorting and expanding
property keys twice when the context stays the same. It also reduces string
allocations and repeated validation work during term definition.

<!-- report -->
## Run report

2026-12-12 UTC · Node.js v26.15.0 · Apple M3 · darwin arm64

Reference `7a93609` → candidate `c72b510` (local checkout).

Across seven credentials, conversion took **74.4% less time** and verification took **57.8% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1078.98 | 275.72 | 74.4% | 3.91× |
| Signature verification | 3184.16 | 1344.35 | 57.8% | 2.37× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 136.14 | 43.28 | 68.2% | 3.15× |
| Alumni (VC 2.0) | 68.74 | 27.37 | 60.2% | 2.51× |
| Status list | 100.60 | 31.89 | 68.3% | 3.15× |
| Open Badge | 454.57 | 77.72 | 82.9% | 5.85× |
| Citizenship | 107.81 | 29.45 | 72.7% | 3.66× |
| Permanent resident | 104.51 | 32.87 | 68.5% | 3.18× |
| European learning | 106.62 | 33.14 | 68.9% | 3.22× |
| Data integrity proof | 137.41 | 41.89 | 69.5% | 3.28× |
| DID | 10.16 | 8.31 | 18.2% | 1.22× |

The standalone proof and DID document are controls excluded from both totals.

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 405.53 | 203.06 | 49.9% | 2.00× |
| Alumni (VC 2.0) | 336.59 | 174.46 | 48.2% | 1.93× |
| Status list | 371.00 | 182.06 | 50.9% | 2.04× |
| Open Badge | 881.17 | 242.33 | 72.5% | 3.64× |
| Citizenship | 407.19 | 174.80 | 57.1% | 2.33× |
| Permanent resident | 400.73 | 181.78 | 54.6% | 2.20× |
| European learning | 381.94 | 185.86 | 51.3% | 2.05× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.70 | 16.79 | 5.2% | 1.05× |
| 100 terms / 0 scoped | 23.52 | 22.19 | 5.6% | 1.06× |
| 100 terms / 1 scoped | 68.90 | 31.19 | 54.7% | 2.21× |
| 100 terms / 10 scoped | 379.70 | 36.34 | 90.4% | 10.45× |
| 500 terms / 10 scoped | 1704.00 | 101.76 | 94.0% | 16.75× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 597.83 | 488.81 | 18.2% | 1.22× |
| Wide | 715.49 | 574.74 | 19.7% | 1.24× |
| Full IRIs | 555.65 | 416.01 | 25.1% | 1.34× |
| Single node | 167.04 | 138.17 | 17.3% | 1.21× |
| Compact IRIs | 776.21 | 632.52 | 18.5% | 1.23× |
| Nested | 673.31 | 551.19 | 18.1% | 1.22× |
| Cold / Simple | 136.78 | 118.28 | 13.5% | 1.16× |
| Cold / Typed | 162.79 | 146.88 | 9.8% | 1.11× |
| Cold / Prefix | 153.75 | 138.02 | 10.2% | 1.11× |
| Cold / Protected | 177.69 | 162.89 | 8.3% | 1.09× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Run the benchmarks

Use Node.js 22.12+ and npm. These commands run all 31 cases against the
**installed snapshots**. They leave the recorded results unchanged.

```sh
npm install
npm run benchmark
```

To run one group, use `npm run benchmark:expand`, `npm run benchmark:scoped`,
`npm run benchmark:rdf` or `npm run benchmark:verify`.

### Reproduce the recorded comparison

For a report marked **local checkout**, use a jsonld.js checkout at the
candidate revision listed at the top of the report with its dependencies
installed. From the benchmark directory, pass the path to that checkout.

```sh
npm run report -- ../jsonld.js
```

This replaces the candidate for all four groups and keeps the installed
reference. The report records the checkout's Git revision. Running
`npm run report` without a path uses both installed snapshots instead.
Both forms rewrite the report, four SVG charts and raw batch timings.

### Installed snapshots

npm installs two GitHub snapshots side by side in `node_modules`.
Both report version `9.0.1-0`, so the URLs in `package.json` pin the commits.

| Package | Revision | Result |
| --- | --- | --- |
| jsonld-candidate | mattcollier/jsonld.js performance branch at 51423c4 | candidateUs |
| jsonld-reference | digitalbazaar/jsonld.js main at 7a93609 | referenceUs |

To benchmark a newer commit, replace the corresponding SHA in
`package.json` and rerun `npm install`. Branch updates do not change the pins.

## Expansion microbenchmarks

To compare expansion across two local checkouts, run
`npm run benchmark:expand -- ../jsonld.js ../jsonld-main` (candidate first).

Expansion uses 11 measured batches. The first six cases measure
`expand()` with warm contexts and 10 calls per
batch. Flat, full IRI, compact IRI and nested inputs have 100 nodes with
10 properties each. Wide uses 10 nodes with 100 properties each. Single
node uses 200 properties. The four cold cases define 250 terms and use
one of them, creating a fresh context resolver and cache for each of 40
calls per batch. All cases compare expanded output after each batch.

## Scoped context microbenchmarks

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
  Contexts and keys resolve locally. Credential tests use warm caches and
  exclude network latency.
- Time reduction is `100 × (1 − candidate / reference)`. Speedup is
  `reference / candidate`. Calculations use unrounded medians.
