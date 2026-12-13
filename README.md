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

Reference `7a93609` → candidate `d06a1b5` (local checkout).

Across seven credentials, conversion took **89.9% less time** and verification took **67.3% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1068.87 | 107.47 | 89.9% | 9.95× |
| Signature verification | 3317.22 | 1083.32 | 67.3% | 3.06× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 138.18 | 16.72 | 87.9% | 8.27× |
| Alumni (VC 2.0) | 68.04 | 14.77 | 78.3% | 4.61× |
| Status list | 111.42 | 12.91 | 88.4% | 8.63× |
| Open Badge | 438.96 | 22.99 | 94.8% | 19.09× |
| Citizenship | 100.04 | 12.03 | 88.0% | 8.31× |
| Permanent resident | 107.58 | 12.49 | 88.4% | 8.62× |
| European learning | 104.64 | 15.56 | 85.1% | 6.73× |
| Data integrity proof | 149.70 | 17.12 | 88.6% | 8.74× |
| DID | 10.32 | 6.11 | 40.7% | 1.69× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3154.54 | 73.81 | 97.7% | 42.74× |
| Unique numbers | 3172.44 | 92.32 | 97.1% | 34.36× |
| Language tags | 1218.30 | 53.83 | 95.6% | 22.63× |
| Repeated numbers | 106.17 | 29.37 | 72.3% | 3.62× |
| Node references | 3296.37 | 193.96 | 94.1% | 17.00× |
| Ten values | 3.61 | 2.92 | 19.2% | 1.24× |
| One value | 0.80 | 0.55 | 30.9% | 1.45× |
| Many subjects | 110.40 | 89.23 | 19.2% | 1.24× |
| With expansion | 3577.64 | 120.94 | 96.6% | 29.58× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 424.82 | 182.00 | 57.2% | 2.33× |
| Alumni (VC 2.0) | 352.59 | 149.56 | 57.6% | 2.36× |
| Status list | 395.81 | 145.79 | 63.2% | 2.71× |
| Open Badge | 891.82 | 170.98 | 80.8% | 5.22× |
| Citizenship | 415.66 | 141.88 | 65.9% | 2.93× |
| Permanent resident | 423.56 | 147.06 | 65.3% | 2.88× |
| European learning | 412.96 | 146.07 | 64.6% | 2.83× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.29 | 13.72 | 20.6% | 1.26× |
| 100 terms / 0 scoped | 24.61 | 19.92 | 19.1% | 1.24× |
| 100 terms / 1 scoped | 69.64 | 28.83 | 58.6% | 2.42× |
| 100 terms / 10 scoped | 394.69 | 28.32 | 92.8% | 13.94× |
| 500 terms / 10 scoped | 1749.35 | 95.33 | 94.6% | 18.35× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 84.80 | 45.33 | 46.5% | 1.87× |
| Compact IRI / 250 | 1093.92 | 206.96 | 81.1% | 5.29× |
| Compact IRI / 500 | 4002.54 | 392.87 | 90.2% | 10.19× |
| Full IRI / 50 | 80.05 | 42.53 | 46.9% | 1.88× |
| Full IRI / 250 | 1047.23 | 202.98 | 80.6% | 5.16× |
| Full IRI / 500 | 4023.29 | 408.83 | 89.8% | 9.84× |
| Scoped / 50 | 537.76 | 119.22 | 77.8% | 4.51× |
| Scoped / 250 | 10824.71 | 1023.83 | 90.5% | 10.57× |
| Scoped / 500 | 41863.33 | 3285.13 | 92.2% | 12.74× |
| Protected / 50 | 38.82 | 35.10 | 9.6% | 1.11× |
| Protected / 250 | 169.54 | 157.60 | 7.0% | 1.08× |
| Protected / 500 | 339.21 | 317.79 | 6.3% | 1.07× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 622.03 | 347.23 | 44.2% | 1.79× |
| Wide | 710.09 | 450.43 | 36.6% | 1.58× |
| Full IRIs | 579.20 | 275.07 | 52.5% | 2.11× |
| Single node | 164.62 | 112.60 | 31.6% | 1.46× |
| Compact IRIs | 811.81 | 376.01 | 53.7% | 2.16× |
| Nested | 687.46 | 407.58 | 40.7% | 1.69× |
| Cold / Simple | 137.75 | 121.20 | 12.0% | 1.14× |
| Cold / Typed | 162.72 | 150.72 | 7.4% | 1.08× |
| Cold / Prefix | 155.43 | 141.59 | 8.9% | 1.10× |
| Cold / Protected | 179.48 | 166.44 | 7.3% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 292.96 | 120.14 | 59.0% | 2.44× |
| Array / Mixed values | 278.78 | 213.71 | 23.3% | 1.30× |
| Array / Nested pairs | 1028.38 | 295.23 | 71.3% | 3.48× |
| Array / Objects | 218.94 | 185.45 | 15.3% | 1.18× |
| Array / Numbers | 205.99 | 72.45 | 64.8% | 2.84× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Context serialization

Build `d06a1b5` uses the processing mode directly as the initial context key.
For repeated plain JSON context objects, it can reuse the serialized key
when the object and its nested definitions are frozen. A weak map holds
the keys. Each resolver still controls its own processed context cache.
Mutable objects, getters, custom serializers and objects containing arrays
continue through normal serialization. The processor never freezes input.

### Six isolated comparisons

Each cell below compares the total time for seven warm credentials.
Each build and loader configuration ran in a fresh Node.js process on
Apple M3 with Node.js 26.15.0. Runs alternated build and loader order.
The range covers six paired reductions. A negative value means slower.

| Comparison | Median time reduction | Range |
| --- | ---: | ---: |
| Standard loader, `d06a1b5` vs `c25bcc0` | 0.7% | -1.2% to 8.9% |
| Frozen loader, `d06a1b5` vs `c25bcc0` | 12.9% | 7.7% to 17.7% |
| Frozen vs standard loader on `d06a1b5` | 8.8% | 6.4% to 12.9% |

The standard loader showed little change. The frozen loader reuses deeply
frozen copies of local context fixtures. It leaves inline credential
contexts mutable. Freezing happens before timing. The fixtures do not
require URL rewriting. Loaders that need the resolver to rewrite relative
context URLs should keep those objects writable.

A separate instrumented pass over all seven credentials counted 28 calls
to `JSON.stringify` on `c25bcc0`, 21 on `d06a1b5` with the standard loader
and 10 with the frozen loader. All four combinations returned identical
RDF datasets. Six additional standard RDF runs against upstream `7a93609`
gave a median **10.71×** speedup (10.17× to 11.22×). The full suite
measured 9.95× in a single run with scoped benchmarks before RDF. These
measurements use different warm-up sequences.

[Raw batch times](results/serialization.json) are in microseconds per call.
Use `d06a1b5` in `../jsonld.js` and `c25bcc0` in `../jsonld-baseline`.
Install dependencies in both checkouts. Run the following
commands six times, reversing their order on even runs. Each prints JSON.
Sum the first seven candidate medians per command. The last two rows are
controls.

```sh
node benchmark.js rdf ../jsonld-baseline --single
node benchmark.js rdf ../jsonld.js --single
node benchmark.js frozen ../jsonld-baseline --single
node benchmark.js frozen ../jsonld.js --single
```

To check both builds together in one process, run the following command.

```sh
npm run benchmark:frozen -- ../jsonld.js ../jsonld-baseline
```

## Earlier RDF measurements for c25bcc0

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
