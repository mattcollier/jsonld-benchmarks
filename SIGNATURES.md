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
