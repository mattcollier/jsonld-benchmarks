# JSON-LD expansion, RDF conversion and signature benchmarks

This suite compares two jsonld.js builds across 57 workloads. It measures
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

Reference `7a93609` → candidate `ba8f4a3` (local checkout).

Across seven credentials, conversion took **74.1% less time** and verification took **59.6% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1057.02 | 273.88 | 74.1% | 3.86× |
| Signature verification | 3188.75 | 1288.33 | 59.6% | 2.48× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 137.89 | 39.42 | 71.4% | 3.50× |
| Alumni (VC 2.0) | 67.55 | 24.77 | 63.3% | 2.73× |
| Status list | 98.44 | 29.14 | 70.4% | 3.38× |
| Open Badge | 444.52 | 80.87 | 81.8% | 5.50× |
| Citizenship | 101.99 | 34.83 | 65.8% | 2.93× |
| Permanent resident | 102.82 | 33.29 | 67.6% | 3.09× |
| European learning | 103.83 | 31.56 | 69.6% | 3.29× |
| Data integrity proof | 135.65 | 38.55 | 71.6% | 3.52× |
| DID | 10.17 | 8.56 | 15.8% | 1.19× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3088.93 | 74.36 | 97.6% | 41.54× |
| Unique numbers | 3079.11 | 94.22 | 96.9% | 32.68× |
| Language tags | 1211.42 | 55.73 | 95.4% | 21.74× |
| Repeated numbers | 103.71 | 29.40 | 71.6% | 3.53× |
| Node references | 3271.88 | 192.99 | 94.1% | 16.95× |
| Ten values | 3.62 | 3.21 | 11.4% | 1.13× |
| One value | 0.77 | 0.76 | 1.5% | 1.02× |
| Many subjects | 111.62 | 103.58 | 7.2% | 1.08× |
| With expansion | 3611.56 | 119.24 | 96.7% | 30.29× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 411.90 | 187.58 | 54.5% | 2.20× |
| Alumni (VC 2.0) | 320.56 | 168.25 | 47.5% | 1.91× |
| Status list | 365.89 | 174.09 | 52.4% | 2.10× |
| Open Badge | 894.00 | 242.22 | 72.9% | 3.69× |
| Citizenship | 402.53 | 168.42 | 58.2% | 2.39× |
| Permanent resident | 399.85 | 172.18 | 56.9% | 2.32× |
| European learning | 394.03 | 175.60 | 55.4% | 2.24× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.74 | 14.79 | 16.7% | 1.20× |
| 100 terms / 0 scoped | 22.27 | 20.08 | 9.9% | 1.11× |
| 100 terms / 1 scoped | 65.63 | 31.61 | 51.8% | 2.08× |
| 100 terms / 10 scoped | 368.37 | 31.95 | 91.3% | 11.53× |
| 500 terms / 10 scoped | 1658.97 | 89.03 | 94.6% | 18.63× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 84.17 | 45.28 | 46.2% | 1.86× |
| Compact IRI / 250 | 1066.69 | 198.67 | 81.4% | 5.37× |
| Compact IRI / 500 | 3924.17 | 373.67 | 90.5% | 10.50× |
| Full IRI / 50 | 80.60 | 42.37 | 47.4% | 1.90× |
| Full IRI / 250 | 1030.19 | 193.92 | 81.2% | 5.31× |
| Full IRI / 500 | 3882.96 | 387.25 | 90.0% | 10.03× |
| Scoped / 50 | 519.13 | 117.66 | 77.3% | 4.41× |
| Scoped / 250 | 10425.54 | 998.44 | 90.4% | 10.44× |
| Scoped / 500 | 40123.21 | 3047.92 | 92.4% | 13.16× |
| Protected / 50 | 38.16 | 34.79 | 8.8% | 1.10× |
| Protected / 250 | 169.06 | 154.92 | 8.4% | 1.09× |
| Protected / 500 | 336.58 | 308.33 | 8.4% | 1.09× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 612.89 | 395.71 | 35.4% | 1.55× |
| Wide | 692.98 | 441.81 | 36.2% | 1.57× |
| Full IRIs | 546.15 | 283.83 | 48.0% | 1.92× |
| Single node | 168.37 | 117.27 | 30.4% | 1.44× |
| Compact IRIs | 746.61 | 377.57 | 49.4% | 1.98× |
| Nested | 683.33 | 453.55 | 33.6% | 1.51× |
| Cold / Simple | 134.65 | 119.80 | 11.0% | 1.12× |
| Cold / Typed | 158.90 | 146.81 | 7.6% | 1.08× |
| Cold / Prefix | 152.63 | 136.03 | 10.9% | 1.12× |
| Cold / Protected | 177.15 | 163.38 | 7.8% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 282.04 | 126.08 | 55.3% | 2.24× |
| Array / Mixed values | 300.77 | 205.73 | 31.6% | 1.46× |
| Array / Nested pairs | 1038.95 | 292.22 | 71.9% | 3.56× |
| Array / Objects | 246.55 | 182.54 | 26.0% | 1.35× |
| Array / Numbers | 210.28 | 71.07 | 66.2% | 2.96× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Run the benchmarks

Use Node.js 22.12+ and npm. These commands run all 57 cases against the
**installed snapshots**. They leave the recorded results unchanged.

```sh
npm install
npm run benchmark
```

To run one group, use `npm run benchmark:contexts`,
`npm run benchmark:expand`, `npm run benchmark:scoped`,
`npm run benchmark:multivalue`, `npm run benchmark:rdf` or `npm run benchmark:verify`.

### Reproduce the recorded comparison

For a report marked **local checkout**, use a jsonld.js checkout at the
candidate revision listed at the top of the report with its dependencies
installed. From the benchmark directory, pass the path to that checkout.

```sh
npm run report -- ../jsonld.js
```

This replaces the candidate for all six groups and keeps the installed
reference. The report records the checkout's Git revision. Running
`npm run report` without a path uses both installed snapshots instead.
Both forms rewrite the report, seven SVG charts and raw batch timings.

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

## Cold context microbenchmarks

Run `npm run benchmark:contexts` to compare 50, 250 and 500 definitions
plus one shared prefix. Each document uses a single property. The first
two groups use compact or full IRIs **as term names**. Their mappings must
expand to the same IRI. The candidate avoids copying the definition map
when validation can use an already resolved prefix.

The scoped group puts a one-term context on every definition. Validation
shares the parent tables until it needs to write. The protected group
uses ordinary names with `@protected: true` as a control. All cases use
11 measured batches with 8, 2 and 1 calls per batch at the three sizes.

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
