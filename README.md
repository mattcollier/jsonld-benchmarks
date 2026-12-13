# JSON-LD expansion, RDF conversion and signature benchmarks

[Base58 conversion and end-to-end Ed25519 measurements](BASE58.md)

[Ed25519 key import and export measurements](ED25519.md)

[Final ECDSA verifier reuse measurements and compatibility tests](VERIFIER.md)

See [RDFC signing, verification and key imports](RDFC.md) for the two Data Integrity suites used by OpenCred.

See the [jsonld-signatures baseline](SIGNATURES.md) for signing, verification data and multi-proof measurements.

This suite compares two jsonld.js builds across 59 workloads. It measures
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

Reference `7a93609` → candidate `b40a39e` (local checkout).

Across seven credentials, conversion took **91.2% less time** and verification took **68.4% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1090.56 | 96.04 | 91.2% | 11.36× |
| Signature verification | 3290.74 | 1038.70 | 68.4% | 3.17× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 141.78 | 14.11 | 90.0% | 10.05× |
| Alumni (VC 2.0) | 69.02 | 12.63 | 81.7% | 5.46× |
| Status list | 110.05 | 11.24 | 89.8% | 9.79× |
| Open Badge | 445.76 | 20.62 | 95.4% | 21.62× |
| Citizenship | 106.85 | 11.45 | 89.3% | 9.33× |
| Permanent resident | 106.15 | 12.28 | 88.4% | 8.65× |
| European learning | 110.94 | 13.71 | 87.6% | 8.09× |
| Data integrity proof | 140.77 | 16.87 | 88.0% | 8.35× |
| DID | 8.86 | 5.09 | 42.5% | 1.74× |

The standalone proof and DID document are controls excluded from both totals.

### RDF conversion of multi-valued properties

The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.

![RDF conversion with 500 values](results/multivalue.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Unique strings | 3158.74 | 64.53 | 98.0% | 48.95× |
| Unique numbers | 3179.06 | 54.56 | 98.3% | 58.27× |
| Language tags | 1210.18 | 42.09 | 96.5% | 28.75× |
| Repeated numbers | 106.83 | 17.61 | 83.5% | 6.07× |
| Node references | 3301.24 | 94.31 | 97.1% | 35.01× |
| Ten values | 3.72 | 2.19 | 41.1% | 1.70× |
| One value | 0.77 | 0.47 | 38.7% | 1.63× |
| Many subjects | 109.84 | 75.18 | 31.6% | 1.46× |
| With expansion | 3617.56 | 94.97 | 97.4% | 38.09× |

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 461.13 | 154.30 | 66.5% | 2.99× |
| Alumni (VC 2.0) | 334.53 | 138.62 | 58.6% | 2.41× |
| Status list | 382.34 | 141.42 | 63.0% | 2.70× |
| Open Badge | 908.38 | 155.93 | 82.8% | 5.83× |
| Citizenship | 377.46 | 147.40 | 60.9% | 2.56× |
| Permanent resident | 408.03 | 150.91 | 63.0% | 2.70× |
| European learning | 418.87 | 150.12 | 64.2% | 2.79× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.86 | 14.04 | 21.4% | 1.27× |
| 100 terms / 0 scoped | 24.46 | 19.29 | 21.2% | 1.27× |
| 100 terms / 1 scoped | 66.67 | 31.88 | 52.2% | 2.09× |
| 100 terms / 10 scoped | 399.75 | 27.93 | 93.0% | 14.31× |
| 500 terms / 10 scoped | 1773.34 | 90.08 | 94.9% | 19.69× |

### Cold context processing

These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.

![Time to process 500 term definitions](results/contexts.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Compact IRI / 50 | 86.52 | 46.32 | 46.5% | 1.87× |
| Compact IRI / 250 | 1067.27 | 200.87 | 81.2% | 5.31× |
| Compact IRI / 500 | 3986.50 | 395.67 | 90.1% | 10.08× |
| Full IRI / 50 | 81.41 | 42.07 | 48.3% | 1.94× |
| Full IRI / 250 | 1040.21 | 199.77 | 80.8% | 5.21× |
| Full IRI / 500 | 3997.50 | 409.96 | 89.7% | 9.75× |
| Scoped / 50 | 531.82 | 116.33 | 78.1% | 4.57× |
| Scoped / 250 | 10871.65 | 1013.56 | 90.7% | 10.73× |
| Scoped / 500 | 41703.54 | 3113.37 | 92.5% | 13.39× |
| Protected / 50 | 36.58 | 33.61 | 8.1% | 1.09× |
| Protected / 250 | 172.54 | 161.58 | 6.4% | 1.07× |
| Protected / 500 | 325.04 | 306.21 | 5.8% | 1.06× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 619.80 | 301.96 | 51.3% | 2.05× |
| Wide | 721.08 | 386.23 | 46.4% | 1.87× |
| Full IRIs | 555.38 | 245.22 | 55.8% | 2.26× |
| Single node | 168.12 | 101.50 | 39.6% | 1.66× |
| Compact IRIs | 793.65 | 356.65 | 55.1% | 2.23× |
| Nested | 704.91 | 348.89 | 50.5% | 2.02× |
| Cold / Simple | 137.03 | 118.83 | 13.3% | 1.15× |
| Cold / Typed | 160.70 | 149.14 | 7.2% | 1.08× |
| Cold / Prefix | 155.30 | 141.93 | 8.6% | 1.09× |
| Cold / Protected | 177.47 | 163.59 | 7.8% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 286.73 | 84.04 | 70.7% | 3.41× |
| Array / Mixed values | 315.31 | 118.55 | 62.4% | 2.66× |
| Array / Nested pairs | 1036.66 | 233.35 | 77.5% | 4.44× |
| Array / Objects | 241.84 | 170.45 | 29.5% | 1.42× |
| Array / References | 165.52 | 113.09 | 31.7% | 1.46× |
| Array / Value objects | 164.28 | 102.91 | 37.4% | 1.60× |
| Array / Numbers | 209.56 | 43.99 | 79.0% | 4.76× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Signature verification CPU profile

![CPU profile of Ed25519Signature2020 verification](results/profile.svg)

On `b40a39e`, Node's Ed25519 verification call took **50.3%** of non-idle
samples (48.5–53.0% across passes). The candidate processor took **20.5%**
(19.0–21.3%). Context processing accounted for **11.4%** of the full profile.
Halving processor CPU cost would save about 10% of total CPU time if the
rest stayed constant.

Each verification converts both the credential and the proof to RDF.
Replaying those inputs separately, the proof took **54.5%, 53.8% and 53.6%**
of combined conversion time across three runs. Each share uses the sum of
seven warm per-credential medians for each input type. The suite starts
both conversions concurrently, so these isolated times cannot be added to
predict verification latency.

The next processor experiment is to trace repeated context resolution and
term definition across those two inputs. Outside the processor, measure
the cost of converting a resolved verification method to a multikey,
exporting it and importing it again to construct the verifier. Base58
also includes decoding the signature itself.

### Reproduce the profile

Run with the candidate checkout at `b40a39e` and the installed reference.

```sh
npm run benchmark:profile -- ../jsonld.js
node benchmark.js proof-rdf ../jsonld.js
```

The first command regenerates [sample counts](results/profile.json) and
the SVG. Run `node profile-chart.js` to redraw from saved counts.
The second command prints one isolated comparison.

Each V8 pass uses 100 warm-ups and 1,200 measured verifications per
credential with a local loader. Signing and altered-input checks run
outside the profile. We pool samples across seven credentials within each
pass and average the three passes equally (requested intervals of 83, 101
and 127 µs). These are sampled CPU shares, not hardware cycle counts.
Each sample counts once at its leaf, using the closest script caller for
native frames without a URL. Runtime and GC includes harness and
unattributed work. The context group combines `context.js`,
`ContextResolver.js` and `ResolvedContext.js`. Node versions can change
the native frame names used for attribution.

## RDF node maps and literals

Build `b40a39e` skips empty subjects for bare references during RDF
conversion. References still receive their blank node identifiers in order,
and later definitions can add properties. Framing, flattening and the public
node map API keep reference-only nodes. The duplicate index stores the
first value directly and allocates a group only on a collision. Ordinary
strings and safe integers also need fewer conversion steps.

Six RDF-only runs with warm contexts gave a median **12.24× speedup**
over upstream `7a93609` (11.95× to 12.53×). Each run used a fresh process.
The full suite above runs scoped cases before RDF and has a different
warm-up sequence.

### Change from 09900cf

These are median time reductions across six paired runs on Node.js
26.15.0 and Apple M3. The first five cases use 500 values on a single
property, starting from expanded JSON-LD. All nine multi-value cases
improved in every run. Signature verification varied with build order.

| Workload | Median reduction | Range |
| --- | ---: | ---: |
| Unique strings | 19.8% | 17.6% to 20.3% |
| Unique numbers | 39.5% | 36.6% to 41.5% |
| Language tags | 19.1% | 9.2% to 30.7% |
| Repeated numbers | 30.4% | 27.8% to 40.7% |
| Node references | 53.1% | 52.4% to 53.7% |
| Ten values | 34.4% | 33.1% to 37.4% |
| One value | 11.3% | 9.1% to 12.6% |
| Many subjects | 14.4% | 13.2% to 16.8% |
| With expansion | 11.7% | 5.0% to 16.3% |
| Seven credentials to RDF | 2.8% | 0.7% to 6.1% |
| Seven credentials to RDF, frozen loader | 3.8% | 0.1% to 6.6% |
| Seven signature verifications | 0.7% | -1.9% to 3.1% |

[Raw batch times](results/rdf-node-map.json) are in microseconds per call.
For multi-value cases and verification, run the full suite with the two
local builds. For the isolated credential comparisons, give each build
its own process. Each credential total sums the seven per-credential
medians. Repeat the commands six times, swapping build positions and
reversing the order of the isolated commands on even runs.

```sh
node benchmark.js all ../jsonld.js ../jsonld-baseline
node benchmark.js rdf ../jsonld.js --single
node benchmark.js rdf ../jsonld-baseline --single
node benchmark.js frozen ../jsonld.js --single
node benchmark.js frozen ../jsonld-baseline --single
node benchmark.js rdf ../jsonld.js node_modules/jsonld-reference
```

## Property expansion and array handling

Compared with `d06a1b5`, `09900cf` reuses term definitions when expanding
properties and skips asynchronous property traversal for simple node
references and scalar value objects. The first flat array for a property
can go straight into the output. Further aliases still merge in order.

Six standard RDF-only runs against upstream `7a93609` gave a median
**11.66× speedup** (11.39× to 11.89×). Each run used a
fresh process. The builds swapped positions between runs. The full report
above includes scoped workloads before RDF, so warm-up differs.

### Change from d06a1b5

The table gives the median and range of six paired time reductions.
A negative number means the new build took longer. Expansion and signature
verification ran in the full suite with alternating build order. The two
RDF comparisons used separate processes for each build to reduce order
effects. Each credential total sums the seven per-credential medians.
Verification varied with build order, so the small difference is inconclusive.

| Workload | Median reduction | Range |
| --- | ---: | ---: |
| Flat | 15.1% | 11.4% to 19.0% |
| Wide | 13.6% | 8.7% to 16.5% |
| Full IRIs | 11.4% | 7.3% to 14.0% |
| Single node | 11.4% | 7.8% to 12.3% |
| Compact IRIs | 6.0% | 4.3% to 9.7% |
| Nested | 13.5% | 9.1% to 16.6% |
| Cold / Simple | 0.4% | -1.5% to 2.8% |
| Cold / Typed | -0.6% | -1.9% to 0.8% |
| Cold / Prefix | 0.5% | -2.4% to 1.2% |
| Cold / Protected | 0.1% | -2.1% to 1.9% |
| Array / Strings | 32.7% | 29.9% to 40.2% |
| Array / Mixed values | 40.3% | 39.4% to 42.1% |
| Array / Nested pairs | 18.7% | 11.8% to 19.8% |
| Array / Objects | 4.6% | 3.5% to 6.4% |
| Array / References | 25.3% | 22.9% to 26.4% |
| Array / Value objects | 35.8% | 33.7% to 36.3% |
| Array / Numbers | 38.5% | 37.6% to 40.9% |
| Seven credentials to RDF | 4.9% | 2.2% to 6.2% |
| Seven credentials to RDF, frozen loader | 4.5% | 3.1% to 5.8% |
| Seven signature verifications | 0.5% | -2.0% to 3.0% |

[Raw samples](results/property-expansion.json) are grouped by run, test
and build. Each array contains batch means in microseconds per operation.
To repeat the comparison, install dependencies at both revisions and run
the commands below six times. Swap checkout positions on even runs. For
the isolated RDF calls, reverse command order on even runs.

```sh
node benchmark.js all ../jsonld.js ../jsonld-baseline
node benchmark.js rdf ../jsonld.js --single
node benchmark.js rdf ../jsonld-baseline --single
node benchmark.js frozen ../jsonld.js --single
node benchmark.js frozen ../jsonld-baseline --single
node benchmark.js rdf ../jsonld.js node_modules/jsonld-reference
```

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

Use Node.js 22.12+ and npm. These commands run all 59 cases against the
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

The seven array cases use eight calls per batch with warm contexts. Mixed
arrays repeat null, false, a number, a string and an explicit value object.
The nested case uses 1,000 two-number arrays. References and value objects
each use 250 single-key objects with either a string `@id` or a numeric
`@value`. Each case compares the final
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
