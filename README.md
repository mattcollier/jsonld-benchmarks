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

Reference `7a93609` → candidate `0e397ca` (local checkout).

Across seven credentials, conversion took **76.6% less time** and verification took **59.5% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1068.56 | 249.96 | 76.6% | 4.27× |
| Signature verification | 3209.25 | 1298.51 | 59.5% | 2.47× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 138.84 | 39.32 | 71.7% | 3.53× |
| Alumni (VC 2.0) | 66.86 | 22.45 | 66.4% | 2.98× |
| Status list | 100.16 | 28.33 | 71.7% | 3.54× |
| Open Badge | 446.62 | 71.06 | 84.1% | 6.29× |
| Citizenship | 102.56 | 26.45 | 74.2% | 3.88× |
| Permanent resident | 107.27 | 31.79 | 70.4% | 3.37× |
| European learning | 106.25 | 30.56 | 71.2% | 3.48× |
| Data integrity proof | 140.45 | 31.30 | 77.7% | 4.49× |
| DID | 9.69 | 7.88 | 18.7% | 1.23× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3105.26 | 89.97 | 97.1% | 34.51× |
| Unique numbers | 3136.64 | 107.61 | 96.6% | 29.15× |
| Language tags | 1210.42 | 51.13 | 95.8% | 23.67× |
| Repeated numbers | 108.01 | 29.54 | 72.6% | 3.66× |
| Node references | 3315.46 | 191.36 | 94.2% | 17.33× |
| Ten values | 3.64 | 3.19 | 12.2% | 1.14× |
| One value | 0.74 | 0.67 | 9.8% | 1.11× |
| Many subjects | 109.36 | 89.01 | 18.6% | 1.23× |
| With expansion | 3463.37 | 122.31 | 96.5% | 28.32× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 407.91 | 189.82 | 53.5% | 2.15× |
| Alumni (VC 2.0) | 326.41 | 165.93 | 49.2% | 1.97× |
| Status list | 388.89 | 171.41 | 55.9% | 2.27× |
| Open Badge | 854.07 | 238.03 | 72.1% | 3.59× |
| Citizenship | 398.72 | 182.40 | 54.3% | 2.19× |
| Permanent resident | 410.32 | 172.80 | 57.9% | 2.37× |
| European learning | 422.93 | 178.11 | 57.9% | 2.37× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.13 | 15.11 | 11.8% | 1.13× |
| 100 terms / 0 scoped | 24.45 | 21.50 | 12.1% | 1.14× |
| 100 terms / 1 scoped | 69.81 | 33.71 | 51.7% | 2.07× |
| 100 terms / 10 scoped | 394.76 | 33.12 | 91.6% | 11.92× |
| 500 terms / 10 scoped | 1744.51 | 94.97 | 94.6% | 18.37× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 85.17 | 46.30 | 45.6% | 1.84× |
| Compact IRI / 250 | 1083.65 | 203.60 | 81.2% | 5.32× |
| Compact IRI / 500 | 4062.96 | 394.46 | 90.3% | 10.30× |
| Full IRI / 50 | 81.19 | 41.49 | 48.9% | 1.96× |
| Full IRI / 250 | 1053.21 | 192.83 | 81.7% | 5.46× |
| Full IRI / 500 | 4013.25 | 378.50 | 90.6% | 10.60× |
| Scoped / 50 | 545.01 | 125.14 | 77.0% | 4.36× |
| Scoped / 250 | 10797.98 | 1025.42 | 90.5% | 10.53× |
| Scoped / 500 | 41748.17 | 3116.71 | 92.5% | 13.39× |
| Protected / 50 | 38.59 | 35.44 | 8.2% | 1.09× |
| Protected / 250 | 174.27 | 161.29 | 7.4% | 1.08× |
| Protected / 500 | 324.42 | 313.87 | 3.2% | 1.03× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 634.41 | 382.53 | 39.7% | 1.66× |
| Wide | 703.25 | 439.03 | 37.6% | 1.60× |
| Full IRIs | 562.48 | 292.68 | 48.0% | 1.92× |
| Single node | 166.99 | 110.39 | 33.9% | 1.51× |
| Compact IRIs | 789.90 | 397.61 | 49.7% | 1.99× |
| Nested | 686.75 | 442.48 | 35.6% | 1.55× |
| Cold / Simple | 135.23 | 117.48 | 13.1% | 1.15× |
| Cold / Typed | 158.60 | 146.96 | 7.3% | 1.08× |
| Cold / Prefix | 153.72 | 137.69 | 10.4% | 1.12× |
| Cold / Protected | 176.53 | 163.14 | 7.6% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 285.20 | 119.15 | 58.2% | 2.39× |
| Array / Mixed values | 279.70 | 210.89 | 24.6% | 1.33× |
| Array / Nested pairs | 1023.56 | 290.75 | 71.6% | 3.52× |
| Array / Objects | 247.95 | 187.45 | 24.4% | 1.32× |
| Array / Numbers | 207.91 | 70.96 | 65.9% | 2.93× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Allocation comparison

This separate experiment compares `0e397ca` with its two-commit baseline
`ba8f4a3` on Node.js 26.15.0 and Apple M3. The new build tracks inherited
protected names in sets until code reads the public flags. It also sorts
up to eight object keys in place. The timing report above uses an earlier
upstream reference.

| Run | Reference bytes | Candidate bytes | Reduction |
| ---: | ---: | ---: | ---: |
| 1 | 632,405 | 535,519 | 15.3% |
| 2 | 629,998 | 535,774 | 15.0% |
| 3 | 637,450 | 534,029 | 16.2% |
| 4 | 636,940 | 535,915 | 15.9% |
| 5 | 632,141 | 536,425 | 15.1% |

The median reduction across runs was **15.3%**. Bytes measure cumulative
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
