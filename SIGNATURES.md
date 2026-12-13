# Linked Data Signatures baseline

The first experiment checks how much timings vary when both versions of
jsonld-signatures have identical library code. The fork at `4bbef46` and
the installed 11.6.0 release have identical `lib/` trees.

| Configuration | jsonld.js | jsonld-signatures |
| --- | --- | --- |
| A | upstream 7a93609 | npm 11.6.0 |
| B | optimized b40a39e | npm 11.6.0 |
| C | optimized b40a39e | local fork 4bbef46 |
| D | upstream 7a93609 | local fork 4bbef46 |

Compare B with C for changes on the optimized processor and A with D for
changes on upstream. Compare A with C for the combined effect.

## Reproduce

Use Node.js 26.15.0 and install the benchmark dependencies with `npm install`.
Pass paths to the optimized processor and signature checkouts, in that order.
Install the processor's dependencies in its checkout. The benchmark supplies
the signature library's runtime dependencies from the installed release.

```sh
npm run --silent benchmark:signatures -- ../jsonld.js_save ../jsonld-signatures > forward.json
npm run --silent benchmark:signatures -- ../jsonld.js_save ../jsonld-signatures DCBA > reverse.json
```

Each configuration runs in a separate process. Node resolution hooks select
the suite's base class and the signature library's JSON-LD dependency. Untimed
probes check inheritance and count calls to the selected processor. Both
runs use the same seven credentials, local loader, fixed test key and fixed
proof dates. The harness compares all 64 verification bytes and both proof
values across configurations, checks each proof result and rejects a changed
credential ID in the single-proof case.

Each job gets a fresh suite. Signing includes a shallow input copy. Two-proof
verification uses the same key and suite for both proofs, created one second
apart. The isolated createVerifyData job uses the unsigned document and
the first proof. Every job runs five warm-up batches and seven measured
batches of 30 operations per credential. Each total sums the seven credential
medians in microseconds. Totals represent a set of seven operations.

## Control runs

Raw samples from the Apple M3 are available in
[forward order](results/signatures-ABCD.json) and
[reverse order](results/signatures-DCBA.json).

| Order | Config | createVerifyData | Sign | Verify one | Verify two |
| --- | --- | ---: | ---: | ---: | ---: |
| ABCD | A | 2446.70 | 3034.40 | 3236.96 | 4898.03 |
| ABCD | B | 365.39 | 844.51 | 1019.75 | 1916.84 |
| ABCD | C | 348.99 | 823.40 | 964.85 | 1701.09 |
| ABCD | D | 2603.46 | 3098.46 | 3301.32 | 5131.34 |
| DCBA | A | 2707.32 | 3140.17 | 3325.39 | 5201.60 |
| DCBA | B | 337.99 | 798.51 | 971.18 | 1706.95 |
| DCBA | C | 342.41 | 801.45 | 960.24 | 1705.33 |
| DCBA | D | 2560.14 | 3013.71 | 3306.54 | 5088.23 |

Every credential used two RDF conversions for createVerifyData, signing
and single-proof verification. Two-proof verification used three, consistent
with the suite reusing the document hash. The next experiment should count
repeated context processing inside the document and proof conversions.

B and C differ by 11.3% on two-proof verification in the forward run and
less than 0.1% in reverse. Treat these differences as run variation. Repeat
paired measurements before attributing a gain to a code change.

## Requesting an RDF dataset directly

Commit `ce418f0` sets `format: null` on the options passed to `toRDF`
instead of deleting the format property after copying the options. The
canonicalizer still receives the original output format. The change applies
to both document and proof and introduces no new cache.

### Isolated createVerifyData timing

Five fresh Node 26.15.0 processes on Apple M3 compared the two
LinkedDataSignature base classes within each process. Both used processor
`b40a39e`, the same loader, signed fixtures and warm processor cache. Each
call constructs a new base instance to avoid a document hash hit. The two
jobs alternate order across batches of 100 operations, with five warm-ups
and 15 measured batches per credential. The last result of every batch
must equal the Ed25519 suite's 64 verification bytes.

| Run | Release µs | Candidate µs | Time reduction |
| --- | ---: | ---: | ---: |
| 1 | 297.93 | 288.82 | 3.1% |
| 2 | 301.07 | 288.77 | 4.1% |
| 3 | 303.61 | 291.25 | 4.1% |
| 4 | 322.41 | 305.50 | 5.2% |
| 5 | 316.28 | 291.17 | 7.9% |

Each time sums seven per-credential medians. The median paired reduction
was **4.1%**. The same comparison with unchanged code at `4bbef46`
had a median slowdown of 0.6%. See the [paired samples](results/verify-data-paired.json)
and [identical-code control](results/verify-data-control.json).

The full [forward](results/format-ABCD.json) and [reverse](results/format-DCBA.json)
runs passed output and verification checks. On the optimized processor,
single-proof verification took 1.4% longer in forward order and 4.8%
less time in reverse. These measurements do not establish an end-to-end
speedup. A separate trial adding Node one-shot SHA-256 gave a similar
median reduction to the format change alone, so it was left out.

### Warm context trace

The trace replays the two canonicalizations separately, checks each
SHA-256 digest against its half of createVerifyData, and counts calls.
The [release](results/signature-trace.json) and
[candidate](results/signature-trace-format.json) produced the same counts.

| Seven inputs | Resolver calls | Processed cache hits | Term definition calls | Canonicalizations | Quads |
| --- | ---: | ---: | ---: | ---: | ---: |
| Documents | 21 | 34/34 | 0 | 7 | 68 |
| Proofs | 21 | 27/34 | 56 | 7 | 28 |

No remote resolution occurred. Each proof rebuilt the eight entries of
the property-scoped context for proofPurpose, including @protected.
The document did not rebuild them. Sharing the top-level context between
the two conversions would therefore miss this cost. Investigate how the
processor identifies the parent of that property scope on repeated calls.

After removing the counters, the trace measures V8 total allocated bytes
over five batches of 200 calls with forced collection before each batch,
after 80 warm-ups. The sum of median createVerifyData allocations fell
from about 821 kB to 790 kB in one comparison. These are allocation
estimates, not measurements of peak memory or retained heap.

### Reproduce the experiment

Use the same checkouts as above, with the signature fork at `ce418f0`.
Repeat the paired command in five fresh processes. For the control,
substitute a checkout of `4bbef46` as the last argument.

```sh
node signatures.js --paired ../jsonld.js_save ../jsonld-signatures
node --expose-gc signatures.js --trace ../jsonld.js_save
node --expose-gc signatures.js --trace ../jsonld.js_save ../jsonld-signatures
```

## Scalar property scopes inside a type scope

The processor at `7874dfe` reuses processed property scopes for scalar
values under copies of a type context. The comparison holds jsonld-signatures
at 11.6.0 and compares with the previous optimized processor `b40a39e`.
Seven credentials were measured with Node 26.15.0 on Apple M3.

| Workload | Candidate loaded first | Candidate loaded second | Balanced median time reduction |
| --- | ---: | ---: | ---: |
| Proof to RDF | 44.86% | 54.38% | 49.89% |
| Document to RDF | −14.92% | 15.17% | 1.22% |
| Single-proof verification | 5.66% | 9.18% | 7.65% |

Positive numbers mean less time. Two runs with identical copies of the
baseline showed a 16.6–18.6% document penalty for the first processor.
The document result is too sensitive to load order to claim a speedup.
Both orders improved proof conversion and verification. The five balanced
verification reductions ranged from 7.15% to 8.00%.

The [warm trace](results/property-trace.json) shows 34/34 proof cache
hits and zero term definition calls, compared with 27/34 and 56 calls
[before the change](results/signature-trace.json). Isolated proof
canonicalization allocated about 286 kB across seven inputs, down from
391 kB in these two traces. The number of quads stayed the same.

### Method and reproduction

Each process captures both RDF inputs from actual Ed25519Signature2020
verification, compares datasets and checks valid and altered credentials.
The harness alternates job order after loading the processors. It uses
five warm-up batches and eleven measured batches of 180 conversions or
50 verifications. Each run sums the per-credential medians. The report
takes the geometric mean of candidate/baseline time ratios for each
opposite-order pair, then reports the median of the five pairs.

Use two processor checkouts with matching dependencies and run the
following commands from the benchmark directory, replacing the paths
with the appropriate checkouts. Repeat each timing command five times
in a new process. For controls use two separate copies of b40a39e.

```sh
node benchmark.js property-scope ../candidate ../baseline
node benchmark.js property-scope ../baseline ../candidate
node --expose-gc signatures.js --trace ../candidate
node property-report.js
```

The last command summarizes the [recorded samples](results/property-scope.json).
The JSON groups the timing arrays under forward, reverse and control.
In the raw files candidate always denotes the first processor argument.

### Validation

Three regression tests cover warm reuse, distinct inherited vocabularies
and warning delivery. Local manifest runs with Mocha and a filesystem
fixture loader had 1,535 passing and 100 pending on the candidate.
The same four cases failed on both builds, covering inherited direction
in expansion and RDF conversion (di13), and native RDF conversion
(0027 and 0028). HTTP loader tests were excluded because the local test
server could not listen. The combined processor and signature fork
(`ce418f0`) also matched upstream verification bytes and both proof
values across all seven fixtures.

## Combined verification profile

With jsonld.js `7874dfe` and jsonld-signatures `ce418f0`, native Ed25519
verification accounted for 56.3% of non-idle CPU samples. The library's
own JavaScript accounted for 2.8%. The table attributes a sample once to
the function doing the work, so CPU spent in dependencies is listed separately.

| Component | CPU share |
| --- | ---: |
| Native Ed25519 verification | 56.3% |
| JSON-LD processor | 14.4% |
| Base58 conversion | 6.1% |
| RDF canonicalization | 5.8% |
| Runtime, harness and GC | 5.0% |
| Key handling | 4.7% |
| Native hashing | 2.8% |
| jsonld-signatures | 2.8% |
| Other libraries | 2.1% |

[CPU samples and allocation counters](results/combined-profile.json)
cover seven warm credentials on Node 26.15.0 and Apple M3. Each CPU pass
uses 100 warm-ups and 1,200 measured single-proof verifications per input,
with requested sampling intervals of 83, 101 and 127 µs. We pool counts
within each pass and average the three shares equally. The combined run
selects both checkouts via Node resolution hooks. The earlier CPU profile
swapped only toRDF, so differences between profiles cannot isolate the
effect of a single commit.

### Allocation costs

V8 allocated about 136 kB per verification on average, ranging from
124 to 160 kB across credentials. [Isolated createVerifyData](results/combined-trace.json)
averaged 100 kB, roughly 74% of the full-operation estimate. These use
separate measurements of total allocated bytes, with five batches of
200 operations per input, forced GC before each batch and the median
per input. These numbers describe allocation traffic. They cannot be
used to size a Cloud Run instance or infer peak resident memory.

A separate [heap sample](results/combined-heap.json) used a 16 KiB
sampling interval over 1,400 verifications, including reclaimed objects.
The largest named JavaScript sites were expand, process in context.js,
and _expandObject. Sites are grouped by their own sampled bytes. Native
frames without source locations remain separate.

### Testing the single-proof case

A [benchmark-only patch](experiments/single-match.patch) tried avoiding
the suite match queue when exactly one proof, purpose and suite are
present. All other cases follow the normal path. The isolated measurement
includes options construction and substitutes successful stub methods
for the suite and purpose. Full verification uses the real Ed25519 suite
and assertion purpose for both jobs. Only the outer ProofSet implementation
differs. Each process alternated job order, with five warm-up and eleven
measured batches of 500 stub or 40 full calls per credential.

Across [three paired runs and three identical-code controls](results/single-match.json),
the median reduction in single-proof stub time was 15.65%. Full
verification ranged from 0.60% slower to 0.39% faster. The control ranged
from 0.41% slower to 0.32% faster. There is no convincing end-to-end
gain, so the library retains its original implementation.

### Reproduce the combined measurements

Use clean checkouts of the revisions above. The summary reads the saved
CPU and trace files. Run the final command with a separate copy of
ce418f0 containing the experimental patch, or an unmodified copy for
the control.

```sh
node --expose-gc signatures.js --profile ../jsonld.js_save ../jsonld-signatures > results/combined-profile.json
node --expose-gc signatures.js --heap ../jsonld.js_save ../jsonld-signatures > results/combined-heap.json
node --expose-gc signatures.js --trace ../jsonld.js_save ../jsonld-signatures > results/combined-trace.json
node signature-summary.js
node signatures.js --proof-set ../jsonld.js_save ../experiment ../jsonld-signatures
```

## Data Integrity proof-data preparation

On Node 26.15.0 and Apple M3, the default DataIntegrityProof.createVerifyData
path ran **8.67× faster** with jsonld.js `7874dfe` than with `7a93609` in
this isolated test. The Data Integrity code stayed fixed at `5449835`.
Only the package version differs from release 2.5.0 at `0b468e7`.

The test supplies its own canonicalization callback using toRDF and
rdf-canonize 5.0.0 with RDFC-1.0. It uses the eddsa-rdfc-2022 proof
fields from the fixture. It does not load a published RDFC cryptosuite,
verify signatures or measure OpenCred request latency. Cryptosuites
may override createVerifyData entirely.

The six VC 2.0 credentials already have the required context. Each job
reuses a suite and supplies a fresh shallow document copy so the
identity-based document hash cache cannot skip document processing.
An independent check builds the 64 expected bytes by concatenating
SHA-256 digests of the canonical proof options and document using the
reference processor. Both implementations must match them before
timing and at the end of each batch.

| Pair | Optimized first (µs) | Reference second (µs) | Reference first (µs) | Optimized second (µs) | Balanced speedup |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 222.38 | 1945.33 | 1988.36 | 250.71 | 8.33× |
| 2 | 231.64 | 2044.21 | 2034.97 | 225.83 | 8.92× |
| 3 | 222.90 | 2020.83 | 1991.07 | 240.21 | 8.67× |

Each column sums per-credential median times across six credentials.
Each process alternates jobs across five warm-up and eleven measured
batches of 60 calls per credential. Each pair uses the geometric mean
of the two reference/optimized ratios. The headline is the median of
three pairs. [Raw samples](results/data-integrity.json) always list
optimized samples first regardless of load order.

Run the following pair three times with clean checkouts at the above
revisions. The harness resolves Data Integrity runtime dependencies
from the benchmark installation.

```sh
node data-integrity.js ../jsonld.js_save ../data-integrity forward
node data-integrity.js ../jsonld.js_save ../data-integrity reverse
```
