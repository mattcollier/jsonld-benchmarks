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

Reference `7a93609` → candidate `1abd84f` (local checkout).

Across seven credentials, conversion took **89.6% less time** and verification took **68.3% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1053.59 | 109.48 | 89.6% | 9.62× |
| Signature verification | 3218.32 | 1021.52 | 68.3% | 3.15× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 146.26 | 15.81 | 89.2% | 9.25× |
| Alumni (VC 2.0) | 67.70 | 13.29 | 80.4% | 5.09× |
| Status list | 101.61 | 13.19 | 87.0% | 7.70× |
| Open Badge | 432.68 | 23.78 | 94.5% | 18.20× |
| Citizenship | 98.57 | 13.02 | 86.8% | 7.57× |
| Permanent resident | 103.73 | 13.99 | 86.5% | 7.41× |
| European learning | 103.03 | 16.40 | 84.1% | 6.28× |
| Data integrity proof | 138.66 | 17.98 | 87.0% | 7.71× |
| DID | 6.65 | 5.52 | 16.9% | 1.20× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3121.61 | 77.18 | 97.5% | 40.45× |
| Unique numbers | 3126.68 | 91.19 | 97.1% | 34.29× |
| Language tags | 1236.45 | 53.18 | 95.7% | 23.25× |
| Repeated numbers | 104.61 | 29.70 | 71.6% | 3.52× |
| Node references | 3284.03 | 188.97 | 94.2% | 17.38× |
| Ten values | 3.72 | 3.21 | 13.6% | 1.16× |
| One value | 0.84 | 0.75 | 10.8% | 1.12× |
| Many subjects | 110.67 | 87.21 | 21.2% | 1.27× |
| With expansion | 3456.93 | 119.62 | 96.5% | 28.90× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 415.78 | 148.18 | 64.4% | 2.81× |
| Alumni (VC 2.0) | 336.06 | 136.32 | 59.4% | 2.47× |
| Status list | 379.21 | 134.40 | 64.6% | 2.82× |
| Open Badge | 897.88 | 161.12 | 82.1% | 5.57× |
| Citizenship | 378.23 | 143.60 | 62.0% | 2.63× |
| Permanent resident | 396.49 | 144.84 | 63.5% | 2.74× |
| European learning | 414.69 | 153.06 | 63.1% | 2.71× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.78 | 14.37 | 19.2% | 1.24× |
| 100 terms / 0 scoped | 23.71 | 20.86 | 12.0% | 1.14× |
| 100 terms / 1 scoped | 70.08 | 25.03 | 64.3% | 2.80× |
| 100 terms / 10 scoped | 382.62 | 30.75 | 92.0% | 12.44× |
| 500 terms / 10 scoped | 1745.99 | 84.99 | 95.1% | 20.54× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 83.65 | 44.92 | 46.3% | 1.86× |
| Compact IRI / 250 | 1043.02 | 196.56 | 81.2% | 5.31× |
| Compact IRI / 500 | 3914.96 | 391.54 | 90.0% | 10.00× |
| Full IRI / 50 | 79.25 | 41.80 | 47.3% | 1.90× |
| Full IRI / 250 | 1038.67 | 195.21 | 81.2% | 5.32× |
| Full IRI / 500 | 3899.33 | 380.00 | 90.3% | 10.26× |
| Scoped / 50 | 534.91 | 119.41 | 77.7% | 4.48× |
| Scoped / 250 | 10712.17 | 1004.83 | 90.6% | 10.66× |
| Scoped / 500 | 41101.17 | 3117.21 | 92.4% | 13.19× |
| Protected / 50 | 37.08 | 34.52 | 6.9% | 1.07× |
| Protected / 250 | 164.92 | 151.92 | 7.9% | 1.09× |
| Protected / 500 | 332.33 | 309.17 | 7.0% | 1.07× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 635.79 | 375.49 | 40.9% | 1.69× |
| Wide | 721.35 | 432.62 | 40.0% | 1.67× |
| Full IRIs | 559.55 | 289.25 | 48.3% | 1.93× |
| Single node | 165.74 | 110.66 | 33.2% | 1.50× |
| Compact IRIs | 816.31 | 395.90 | 51.5% | 2.06× |
| Nested | 697.74 | 427.36 | 38.8% | 1.63× |
| Cold / Simple | 139.39 | 120.71 | 13.4% | 1.15× |
| Cold / Typed | 163.87 | 148.40 | 9.4% | 1.10× |
| Cold / Prefix | 155.58 | 139.71 | 10.2% | 1.11× |
| Cold / Protected | 179.73 | 165.76 | 7.8% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 286.10 | 119.31 | 58.3% | 2.40× |
| Array / Mixed values | 283.81 | 207.03 | 27.1% | 1.37× |
| Array / Nested pairs | 1021.95 | 288.09 | 71.8% | 3.55× |
| Array / Objects | 249.58 | 186.86 | 25.1% | 1.34× |
| Array / Numbers | 206.47 | 69.93 | 66.1% | 2.95× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Type-scoped context reuse

Build `89912ab` can reuse a processed inline type scope on later expansions
under the same parent. Results share the existing bounded context cache.
The processor skips reuse when processing emits events, the scope depends
on a loader or base URL, or the parent has been exposed via
`processContext()`. The credential measurements use warm caches. A first
request still pays the cost of processing the scope.

### Nested type scopes

When expansion leaves a type scope, each child still gets a fresh read-only
clone of the parent. Build `1abd84f` lets those clones share a cache key for
nested type definitions. Their key is separate from the original parent's
key because the clone inherits only some of the parent's fields.

Six runs compared `1abd84f` with its immediate parent `89912ab` on Node.js
26.15.0 and Apple M3. The builds swapped positions every run. Times and
allocation totals sum the seven per-credential medians within each run.
The table shows the median and range of the six percentage reductions.

| Workload | Median reduction | Range |
| --- | ---: | ---: |
| Seven credentials to RDF | 32.5% | 22.3–40.7% |
| Seven signature verifications | 4.1% | 1.8–7.2% |
| Open Badge to RDF | 58.8% | 47.9–65.5% |
| Status list to RDF | 35.0% | 26.8–43.3% |
| Open Badge verification | 19.0% | 15.2–21.2% |

Build order affected the size of the gains. The data integrity proof
control took 6.0% longer at the median in the full comparison. In six
follow-up comparisons running only that fixture in separate processes
with 500 calls per batch, the median was 0.9% faster. The proof fixture
contains no nested type scopes.

To repeat the comparison, install dependencies in both checkouts. Run
these commands three times each in alternating order. The first path is
always the candidate in the console output. For the reversed runs,
calculate the reduction as `100 × (1 − referenceUs / candidateUs)`.

```sh
node benchmark.js all ../jsonld.js ../jsonld-baseline
node benchmark.js all ../jsonld-baseline ../jsonld.js
```

## Allocation comparison

These measurements use the same two revisions and alternating order.
The columns below always show `89912ab` as the reference and `1abd84f`
as the candidate. The main timing report above uses the upstream reference.

| Run | Reference bytes | Candidate bytes | Reduction |
| ---: | ---: | ---: | ---: |
| 1 | 402,128 | 322,818 | 19.7% |
| 2 | 428,744 | 308,988 | 27.9% |
| 3 | 401,599 | 322,463 | 19.7% |
| 4 | 430,321 | 307,953 | 28.4% |
| 5 | 402,312 | 320,750 | 20.3% |
| 6 | 427,454 | 307,004 | 28.2% |

The median reduction across runs was **24.1%**. Bytes measure cumulative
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
