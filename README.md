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

Reference `7a93609` → candidate `89912ab` (local checkout).

Across seven credentials, conversion took **83.7% less time** and verification took **66.5% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1060.04 | 172.74 | 83.7% | 6.14× |
| Signature verification | 3258.90 | 1091.87 | 66.5% | 2.98× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 135.94 | 17.75 | 86.9% | 7.66× |
| Alumni (VC 2.0) | 65.99 | 14.51 | 78.0% | 4.55× |
| Status list | 98.70 | 20.38 | 79.4% | 4.84× |
| Open Badge | 447.07 | 59.27 | 86.7% | 7.54× |
| Citizenship | 102.17 | 15.55 | 84.8% | 6.57× |
| Permanent resident | 105.89 | 23.32 | 78.0% | 4.54× |
| European learning | 104.28 | 21.96 | 78.9% | 4.75× |
| Data integrity proof | 141.98 | 16.67 | 88.3% | 8.52× |
| DID | 7.00 | 5.74 | 18.0% | 1.22× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3114.42 | 74.32 | 97.6% | 41.91× |
| Unique numbers | 3107.93 | 92.24 | 97.0% | 33.70× |
| Language tags | 1235.52 | 52.46 | 95.8% | 23.55× |
| Repeated numbers | 103.82 | 30.28 | 70.8% | 3.43× |
| Node references | 3273.90 | 191.96 | 94.1% | 17.06× |
| Ten values | 3.58 | 3.15 | 12.0% | 1.14× |
| One value | 0.78 | 0.70 | 9.9% | 1.11× |
| Many subjects | 111.95 | 87.22 | 22.1% | 1.28× |
| With expansion | 3447.90 | 116.85 | 96.6% | 29.51× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 399.44 | 150.12 | 62.4% | 2.66× |
| Alumni (VC 2.0) | 329.41 | 137.01 | 58.4% | 2.40× |
| Status list | 387.80 | 140.07 | 63.9% | 2.77× |
| Open Badge | 923.73 | 217.09 | 76.5% | 4.25× |
| Citizenship | 403.20 | 143.82 | 64.3% | 2.80× |
| Permanent resident | 403.36 | 147.64 | 63.4% | 2.73× |
| European learning | 411.97 | 156.13 | 62.1% | 2.64× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.39 | 14.45 | 16.9% | 1.20× |
| 100 terms / 0 scoped | 23.28 | 20.38 | 12.4% | 1.14× |
| 100 terms / 1 scoped | 65.54 | 27.66 | 57.8% | 2.37× |
| 100 terms / 10 scoped | 376.66 | 31.45 | 91.7% | 11.98× |
| 500 terms / 10 scoped | 1699.82 | 88.88 | 94.8% | 19.13× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 84.79 | 46.10 | 45.6% | 1.84× |
| Compact IRI / 250 | 1038.17 | 200.50 | 80.7% | 5.18× |
| Compact IRI / 500 | 3970.08 | 385.92 | 90.3% | 10.29× |
| Full IRI / 50 | 79.67 | 41.57 | 47.8% | 1.92× |
| Full IRI / 250 | 1061.13 | 191.94 | 81.9% | 5.53× |
| Full IRI / 500 | 3960.83 | 393.12 | 90.1% | 10.08× |
| Scoped / 50 | 536.75 | 119.19 | 77.8% | 4.50× |
| Scoped / 250 | 10591.67 | 979.00 | 90.8% | 10.82× |
| Scoped / 500 | 40726.42 | 3066.67 | 92.5% | 13.28× |
| Protected / 50 | 38.22 | 35.09 | 8.2% | 1.09× |
| Protected / 250 | 173.23 | 159.62 | 7.9% | 1.09× |
| Protected / 500 | 323.25 | 297.08 | 8.1% | 1.09× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 616.22 | 366.87 | 40.5% | 1.68× |
| Wide | 707.10 | 442.21 | 37.5% | 1.60× |
| Full IRIs | 570.42 | 289.69 | 49.2% | 1.97× |
| Single node | 167.60 | 112.91 | 32.6% | 1.48× |
| Compact IRIs | 766.01 | 384.13 | 49.9% | 1.99× |
| Nested | 682.02 | 429.89 | 37.0% | 1.59× |
| Cold / Simple | 136.99 | 117.35 | 14.3% | 1.17× |
| Cold / Typed | 161.79 | 147.45 | 8.9% | 1.10× |
| Cold / Prefix | 153.67 | 136.94 | 10.9% | 1.12× |
| Cold / Protected | 179.31 | 166.41 | 7.2% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 280.05 | 119.67 | 57.3% | 2.34× |
| Array / Mixed values | 304.52 | 202.81 | 33.4% | 1.50× |
| Array / Nested pairs | 1008.46 | 287.21 | 71.5% | 3.51× |
| Array / Objects | 243.82 | 180.66 | 25.9% | 1.35× |
| Array / Numbers | 205.14 | 71.44 | 65.2% | 2.87× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Type-scoped context reuse

Build `89912ab` can reuse a processed inline type scope on later expansions
under the same parent. Results share the existing bounded context cache.
The processor skips reuse when processing emits events, the scope depends
on a loader or base URL, or the parent has been exposed via
`processContext()`. The credential measurements use warm caches. A first
request still pays the cost of processing the scope.

### Incremental timing

Five local runs compared `89912ab` with its immediate parent `0e397ca`
on Node.js 26.15.0 and Apple M3. Each credential total sums seven median
times before calculating the reduction. The table shows the median and
range of the five reductions, calculated from timings rounded to 0.01 µs.

| Workload | Median reduction | Range |
| --- | ---: | ---: |
| Seven credentials to RDF | 30.8% | 27.0–32.3% |
| Seven signature verifications | 13.7% | 12.9–14.8% |
| University degree to RDF | 60.7% | 58.7–61.9% |
| Alumni to RDF | 39.6% | 38.8–41.3% |
| Open Badge to RDF | 12.4% | 0.9–17.5% |
| Data integrity proof to RDF | 41.4% | 41.1–45.0% |

Cold processing of 250 scoped terms took 4.1% longer in the initial
comparison. In ten follow-up runs alternating build order with each
checkout's own resolver, the median difference was 0.3% slower.

## Allocation comparison

The same two builds were measured separately for allocation during RDF
conversion. The reference here is `0e397ca`. The main run report above
uses the earlier upstream reference.

| Run | Reference bytes | Candidate bytes | Reduction |
| ---: | ---: | ---: | ---: |
| 1 | 544,216 | 436,969 | 19.7% |
| 2 | 537,321 | 425,390 | 20.8% |
| 3 | 541,070 | 427,445 | 21.0% |
| 4 | 542,358 | 432,104 | 20.3% |
| 5 | 545,787 | 433,784 | 20.5% |

The median reduction across runs was **20.5%**. Bytes measure cumulative
V8 allocation while converting one of each of the seven credentials.
They do not measure peak memory or retained heap size.

Run `npm run benchmark:memory` on Node.js 26 for the installed snapshots,
or pass two checkouts with dependencies installed, candidate first.

```sh
npm run benchmark:memory -- ../jsonld.js ../jsonld-baseline
```

Each run warms up each build with 100 conversions per credential. It
alternates build order over five batches of 250 calls and forces collection
before each batch. It sums the seven median per-call deltas of V8's
`total_allocated_bytes` counter. This experiment runs separately from the
timing suite and is not overwritten by `npm run report`.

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
