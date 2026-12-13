# JSON-LD expansion, RDF conversion and signature benchmarks

This suite compares two jsonld.js builds across 57 workloads. It measures
property expansion, scoped contexts, credential conversion and
Ed25519Signature2020 verification. Each workload checks correctness as it runs.

The processor reuses type scopes across siblings, shares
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

Reference `7a93609` → candidate `c25bcc0` (local checkout).

Across seven credentials, conversion took **90.3% less time** and verification took **68.3% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1076.52 | 104.27 | 90.3% | 10.32× |
| Signature verification | 3249.70 | 1030.42 | 68.3% | 3.15× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 149.07 | 16.78 | 88.7% | 8.88× |
| Alumni (VC 2.0) | 68.03 | 14.01 | 79.4% | 4.86× |
| Status list | 107.59 | 12.13 | 88.7% | 8.87× |
| Open Badge | 438.83 | 21.92 | 95.0% | 20.02× |
| Citizenship | 100.32 | 11.66 | 88.4% | 8.61× |
| Permanent resident | 106.23 | 12.62 | 88.1% | 8.42× |
| European learning | 106.44 | 15.16 | 85.8% | 7.02× |
| Data integrity proof | 143.73 | 16.35 | 88.6% | 8.79× |
| DID | 6.86 | 5.03 | 26.6% | 1.36× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3166.54 | 74.68 | 97.6% | 42.40× |
| Unique numbers | 3150.74 | 93.54 | 97.0% | 33.68× |
| Language tags | 1211.63 | 53.89 | 95.6% | 22.48× |
| Repeated numbers | 107.01 | 30.12 | 71.9% | 3.55× |
| Node references | 3315.90 | 191.49 | 94.2% | 17.32× |
| Ten values | 3.71 | 3.18 | 14.5% | 1.17× |
| One value | 0.85 | 0.61 | 27.9% | 1.39× |
| Many subjects | 110.23 | 90.33 | 18.1% | 1.22× |
| With expansion | 3500.61 | 121.49 | 96.5% | 28.81× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 404.81 | 148.26 | 63.4% | 2.73× |
| Alumni (VC 2.0) | 339.23 | 140.58 | 58.6% | 2.41× |
| Status list | 377.10 | 141.05 | 62.6% | 2.67× |
| Open Badge | 915.34 | 159.95 | 82.5% | 5.72× |
| Citizenship | 411.62 | 144.11 | 65.0% | 2.86× |
| Permanent resident | 387.60 | 146.46 | 62.2% | 2.65× |
| European learning | 413.99 | 150.02 | 63.8% | 2.76× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 18.26 | 13.97 | 23.5% | 1.31× |
| 100 terms / 0 scoped | 24.62 | 21.09 | 14.4% | 1.17× |
| 100 terms / 1 scoped | 78.15 | 32.97 | 57.8% | 2.37× |
| 100 terms / 10 scoped | 388.80 | 29.92 | 92.3% | 12.99× |
| 500 terms / 10 scoped | 1742.44 | 88.91 | 94.9% | 19.60× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 85.42 | 46.49 | 45.6% | 1.84× |
| Compact IRI / 250 | 1066.25 | 202.87 | 81.0% | 5.26× |
| Compact IRI / 500 | 3973.87 | 406.71 | 89.8% | 9.77× |
| Full IRI / 50 | 81.56 | 42.61 | 47.7% | 1.91× |
| Full IRI / 250 | 1093.54 | 198.60 | 81.8% | 5.51× |
| Full IRI / 500 | 4067.50 | 405.38 | 90.0% | 10.03× |
| Scoped / 50 | 540.72 | 120.68 | 77.7% | 4.48× |
| Scoped / 250 | 10821.48 | 997.75 | 90.8% | 10.85× |
| Scoped / 500 | 41550.83 | 3136.50 | 92.5% | 13.25× |
| Protected / 50 | 38.46 | 34.56 | 10.1% | 1.11× |
| Protected / 250 | 169.08 | 154.92 | 8.4% | 1.09× |
| Protected / 500 | 340.17 | 314.33 | 7.6% | 1.08× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 648.10 | 371.69 | 42.6% | 1.74× |
| Wide | 728.03 | 455.46 | 37.4% | 1.60× |
| Full IRIs | 572.40 | 267.18 | 53.3% | 2.14× |
| Single node | 178.29 | 121.42 | 31.9% | 1.47× |
| Compact IRIs | 864.29 | 419.37 | 51.5% | 2.06× |
| Nested | 714.14 | 438.51 | 38.6% | 1.63× |
| Cold / Simple | 138.81 | 124.01 | 10.7% | 1.12× |
| Cold / Typed | 165.58 | 152.15 | 8.1% | 1.09× |
| Cold / Prefix | 157.30 | 143.24 | 8.9% | 1.10× |
| Cold / Protected | 181.88 | 167.88 | 7.7% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 290.96 | 122.64 | 57.9% | 2.37× |
| Array / Mixed values | 313.18 | 203.58 | 35.0% | 1.54× |
| Array / Nested pairs | 1055.16 | 303.60 | 71.2% | 3.48× |
| Array / Objects | 247.20 | 182.81 | 26.0% | 1.35× |
| Array / Numbers | 206.89 | 70.76 | 65.8% | 2.92× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Repeated RDF measurements

Build `c25bcc0` reuses successful absolute IRI checks for primitive strings
of 12–256 UTF-16 code units. The processor keeps up to 256 strings and
requires an exact match before skipping validation. It also avoids some
temporary objects and arrays during option and event handler setup.

Six RDF-only runs on Node.js 26.15.0 and Apple M3 gave a **median 10.92×
speedup** over upstream `7a93609` across seven warm credentials. Each run
used a new process. The two builds swapped positions between runs and
alternated execution order within each run. The full suite above runs
scoped benchmarks before RDF, so its warm-up history differs.

| Run | First build | Upstream (µs) | c25bcc0 (µs) | Speedup |
| ---: | --- | ---: | ---: | ---: |
| 1 | c25bcc0 | 1069.22 | 96.88 | 11.04× |
| 2 | 7a93609 | 1061.16 | 97.86 | 10.84× |
| 3 | c25bcc0 | 1083.12 | 97.82 | 11.07× |
| 4 | 7a93609 | 1063.46 | 97.13 | 10.95× |
| 5 | c25bcc0 | 1079.60 | 99.08 | 10.90× |
| 6 | 7a93609 | 1068.17 | 98.32 | 10.86× |

[Raw RDF samples](results/rdf-repeats.json) list the first build's batches
followed by the second build's batches for each credential. To reproduce,
check out `c25bcc0` in `../jsonld.js`, install dependencies in both projects
and run this pair three times. For the second command, divide the first
build's total by the second build's total to get the speedup.

```sh
node benchmark.js rdf ../jsonld.js node_modules/jsonld-reference
node benchmark.js rdf node_modules/jsonld-reference ../jsonld.js
```

### Change from the preceding commit

Compared with `1abd84f`, six full-suite runs showed a 6.8% median reduction
in RDF time, but the result changed sign with build order. Six additional
comparisons running each build in a separate process showed a 6.4% median
reduction (3.8–8.3%). The full-suite signature verification difference
was small and order-sensitive (1.5% median reduction). The node reference
workload took 1.6% longer at the median. Allocation was essentially flat.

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
