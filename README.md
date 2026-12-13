# JSON-LD expansion, RDF conversion and signature benchmarks

This suite compares two jsonld.js builds across 36 workloads. It measures
property expansion, scoped contexts, credential conversion and
Ed25519Signature2020 verification. Each workload checks correctness as it runs.

The latest optimization work reuses type scopes across siblings, shares
read-only term tables when leaving a scope, and avoids sorting and expanding
property keys twice when the context stays the same. It also reduces string
allocations and repeated validation work during term definition. Scalar
values can reuse the expanded property without an asynchronous call per
value. Flattening nested arrays now appends items without copying the
accumulated output for every inner array.

<!-- report -->
## Run report

2026-12-13 UTC · Node.js v26.15.0 · Apple M3 · darwin arm64

Reference `7a93609` → candidate `8456b19` (local checkout).

Across seven credentials, conversion took **73.5% less time** and verification took **58.1% less time**.

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| JSON-LD to RDF | 1062.38 | 281.96 | 73.5% | 3.77× |
| Signature verification | 3113.50 | 1304.26 | 58.1% | 2.39× |

Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.

### JSON-LD to RDF

![Conversion time by credential](results/rdf.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 138.01 | 42.84 | 69.0% | 3.22× |
| Alumni (VC 2.0) | 66.53 | 25.39 | 61.8% | 2.62× |
| Status list | 99.61 | 29.84 | 70.0% | 3.34× |
| Open Badge | 446.06 | 87.17 | 80.5% | 5.12× |
| Citizenship | 102.30 | 31.90 | 68.8% | 3.21× |
| Permanent resident | 105.98 | 31.70 | 70.1% | 3.34× |
| European learning | 103.89 | 33.11 | 68.1% | 3.14× |
| Data integrity proof | 137.41 | 38.41 | 72.0% | 3.58× |
| DID | 8.82 | 7.39 | 16.2% | 1.19× |

The standalone proof and DID document are controls excluded from both totals.

### Ed25519Signature2020 verification

![Signature verification time by credential](results/verify.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| University degree | 408.25 | 195.01 | 52.2% | 2.09× |
| Alumni (VC 2.0) | 327.28 | 165.41 | 49.5% | 1.98× |
| Status list | 367.40 | 180.44 | 50.9% | 2.04× |
| Open Badge | 863.17 | 234.72 | 72.8% | 3.68× |
| Citizenship | 365.96 | 173.27 | 52.7% | 2.11× |
| Permanent resident | 388.98 | 176.56 | 54.6% | 2.20× |
| European learning | 392.46 | 178.84 | 54.4% | 2.19× |

### Scoped contexts

![Scoped context conversion times](results/scoped.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| 5 terms / 0 scoped | 17.17 | 14.68 | 14.5% | 1.17× |
| 100 terms / 0 scoped | 22.43 | 20.37 | 9.2% | 1.10× |
| 100 terms / 1 scoped | 71.47 | 30.06 | 57.9% | 2.38× |
| 100 terms / 10 scoped | 378.15 | 32.77 | 91.3% | 11.54× |
| 500 terms / 10 scoped | 1676.71 | 101.81 | 93.9% | 16.47× |

### JSON-LD expansion

The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.

![Expansion time by document and context shape](results/expand.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Flat | 618.63 | 378.49 | 38.8% | 1.63× |
| Wide | 712.15 | 435.95 | 38.8% | 1.63× |
| Full IRIs | 527.98 | 293.58 | 44.4% | 1.80× |
| Single node | 167.20 | 112.27 | 32.9% | 1.49× |
| Compact IRIs | 765.00 | 371.45 | 51.4% | 2.06× |
| Nested | 701.17 | 450.03 | 35.8% | 1.56× |
| Cold / Simple | 133.72 | 118.63 | 11.3% | 1.13× |
| Cold / Typed | 161.37 | 147.79 | 8.4% | 1.09× |
| Cold / Prefix | 152.26 | 135.83 | 10.8% | 1.12× |
| Cold / Protected | 177.16 | 163.65 | 7.6% | 1.08× |

### Array expansion

Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.

![Array expansion by element type](results/arrays.svg)

| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |
| --- | ---: | ---: | ---: | ---: |
| Array / Strings | 283.75 | 119.46 | 57.9% | 2.38× |
| Array / Mixed values | 309.63 | 205.10 | 33.8% | 1.51× |
| Array / Nested pairs | 1041.95 | 277.84 | 73.3% | 3.75× |
| Array / Objects | 246.60 | 181.94 | 26.2% | 1.36× |
| Array / Numbers | 205.10 | 69.26 | 66.2% | 2.96× |

Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)
<!-- end report -->

## Run the benchmarks

Use Node.js 22.12+ and npm. These commands run all 36 cases against the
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
Both forms rewrite the report, five SVG charts and raw batch timings.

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
