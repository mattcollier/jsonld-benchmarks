# JSON-LD expansion, RDF conversion and signature benchmarks

This suite compares two jsonld.js builds across 45 workloads. It measures
property expansion, scoped contexts, credential conversion and
Ed25519Signature2020 verification. Each workload checks correctness as it runs.

The latest optimization work reuses type scopes across siblings, shares
read-only term tables when leaving a scope, and avoids sorting and expanding
property keys twice when the context stays the same. It also reduces string
allocations and repeated validation work during term definition. Scalar
values can reuse the expanded property without an asynchronous call per
value. Flattening nested arrays now appends items without copying the
accumulated output for every inner array.

During node map creation, a property with at least 16 inputs can use a
temporary index to find potential duplicates by literal value or node ID.
The processor still checks equality within each group. This trades extra
memory for fewer comparisons, with the largest gains on long arrays of
distinct values. Short properties keep the original scan.

<!-- report -->
## Run report

2026-12-13 UTC · Node.js v26.15.0 · Apple M3 · darwin arm64

Reference `7a93609` → candidate `f9858f5` (local checkout).

Across seven credentials, conversion took **73.6% less time** and verification took **57.7% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1136.69 | 300.61 | 73.6% | 3.78× |
| Signature verification | 3224.94 | 1365.64 | 57.7% | 2.36× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 144.53 | 42.30 | 70.7% | 3.42× |
| Alumni (VC 2.0) | 68.15 | 24.43 | 64.2% | 2.79× |
| Status list | 103.15 | 31.18 | 69.8% | 3.31× |
| Open Badge | 469.85 | 90.50 | 80.7% | 5.19× |
| Citizenship | 112.61 | 34.32 | 69.5% | 3.28× |
| Permanent resident | 116.01 | 34.66 | 70.1% | 3.35× |
| European learning | 122.39 | 43.21 | 64.7% | 2.83× |
| Data integrity proof | 142.77 | 38.34 | 73.1% | 3.72× |
| DID | 8.28 | 6.96 | 16.0% | 1.19× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3201.49 | 79.15 | 97.5% | 40.45× |
| Unique numbers | 3169.37 | 94.79 | 97.0% | 33.44× |
| Language tags | 1206.61 | 54.77 | 95.5% | 22.03× |
| Repeated numbers | 105.86 | 29.77 | 71.9% | 3.56× |
| Node references | 3300.33 | 190.72 | 94.2% | 17.30× |
| Ten values | 3.57 | 3.19 | 10.4% | 1.12× |
| One value | 0.79 | 0.80 | -0.7% | 0.99× |
| Many subjects | 109.61 | 106.58 | 2.8% | 1.03× |
| With expansion | 3492.65 | 119.88 | 96.6% | 29.14× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 419.20 | 191.68 | 54.3% | 2.19× |
| Alumni (VC 2.0) | 336.37 | 173.51 | 48.4% | 1.94× |
| Status list | 394.87 | 177.38 | 55.1% | 2.23× |
| Open Badge | 886.65 | 250.47 | 71.8% | 3.54× |
| Citizenship | 395.24 | 178.98 | 54.7% | 2.21× |
| Permanent resident | 403.67 | 208.29 | 48.4% | 1.94× |
| European learning | 388.94 | 185.33 | 52.3% | 2.10× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.93 | 15.04 | 16.1% | 1.19× |
| 100 terms / 0 scoped | 22.76 | 19.37 | 14.9% | 1.17× |
| 100 terms / 1 scoped | 64.04 | 32.20 | 49.7% | 1.99× |
| 100 terms / 10 scoped | 366.86 | 41.41 | 88.7% | 8.86× |
| 500 terms / 10 scoped | 1752.47 | 92.34 | 94.7% | 18.98× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 631.33 | 374.21 | 40.7% | 1.69× |
| Wide | 708.28 | 449.94 | 36.5% | 1.57× |
| Full IRIs | 571.99 | 292.74 | 48.8% | 1.95× |
| Single node | 164.12 | 113.82 | 30.6% | 1.44× |
| Compact IRIs | 841.17 | 410.20 | 51.2% | 2.05× |
| Nested | 741.47 | 488.77 | 34.1% | 1.52× |
| Cold / Simple | 144.91 | 129.28 | 10.8% | 1.12× |
| Cold / Typed | 167.91 | 159.74 | 4.9% | 1.05× |
| Cold / Prefix | 152.21 | 137.52 | 9.7% | 1.11× |
| Cold / Protected | 177.62 | 164.44 | 7.4% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 291.29 | 121.96 | 58.1% | 2.39× |
| Array / Mixed values | 279.86 | 215.89 | 22.9% | 1.30× |
| Array / Nested pairs | 998.19 | 287.03 | 71.2% | 3.48× |
| Array / Objects | 240.18 | 182.41 | 24.1% | 1.32× |
| Array / Numbers | 202.40 | 70.52 | 65.2% | 2.87× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Run the benchmarks

Use Node.js 22.12+ and npm. These commands run all 45 cases against the
**installed snapshots**. They leave the recorded results unchanged.

```sh
npm install
npm run benchmark
```

To run one group, use `npm run benchmark:expand`, `npm run benchmark:scoped`,
`npm run benchmark:multivalue`, `npm run benchmark:rdf` or `npm run benchmark:verify`.

### Reproduce the recorded comparison

For a report marked **local checkout**, use a jsonld.js checkout at the
candidate revision listed at the top of the report with its dependencies
installed. From the benchmark directory, pass the path to that checkout.

```sh
npm run report -- ../jsonld.js
```

This replaces the candidate for all five groups and keeps the installed
reference. The report records the checkout's Git revision. Running
`npm run report` without a path uses both installed snapshots instead.
Both forms rewrite the report, six SVG charts and raw batch timings.

### Installed snapshots

npm installs two GitHub snapshots side by side in `node_modules`.
Both report version `9.0.1-0`, so the URLs in `package.json` pin the commits.

| Package | Revision | Result |
| --- | --- | --- |
| jsonld-candidate | mattcollier/jsonld.js performance branch at 51423c4 | candidateUs |
| jsonld-reference | digitalbazaar/jsonld.js main at 7a93609 | referenceUs |

To benchmark a newer commit, replace the corresponding SHA in
`package.json` and rerun `npm install`. Branch updates do not change the pins.

## Multi-valued RDF properties

Run `npm run benchmark:multivalue` to isolate the cost of building the node
map and emitting RDF quads. Eight cases use `skipExpansion: true`. The ninth
includes expansion. Each case checks both quad count and dataset equality
over 11 measured batches. Calls per batch are recorded in `results/run.json`.

The language case uses 100 strings in two languages, producing 200 quads.
Repeated numbers cycle through ten values. The controls use one subject
with one or ten values, or 250 subjects with one value each. The credential
totals exclude all nine cases.

## Expansion microbenchmarks

To compare expansion across two local checkouts, run
`npm run benchmark:expand -- ../jsonld.js ../jsonld-main` (candidate first).

Expansion uses 11 measured batches. The first six cases measure
`expand()` with warm contexts and 10 calls per
batch. Flat, full IRI, compact IRI and nested inputs have 100 nodes with
10 properties each. Wide uses 10 nodes with 100 properties each. Single
node uses 200 properties. The four cold cases define 250 terms and use
one of them, creating a fresh context resolver and cache for each of 40
calls per batch.

The five array cases use eight calls per batch with warm contexts. Mixed
arrays repeat null, false, a number, a string and an explicit value object.
The nested case uses 1,000 two-number arrays. Each case compares the final
expanded output of every batch with the reference.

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
- Credential and scoped RDF conversion use 11 measured batches of 80 calls each (20 for the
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
