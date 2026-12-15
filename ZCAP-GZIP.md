# Native gzip for signing delegated ZCAP requests

The [Node implementation](https://github.com/mattcollier/http-signature-zcap-invoke/commit/f02055547603e297b8cfba34252d9b9ba0af920d)
reduced median delegated signing time by 36–44% compared with
[190952b](https://github.com/digitalbazaar/http-signature-zcap-invoke/commit/190952bf6e28be98cb94de888a0c01f30a69332f)
using pako 2.2.0. Root invocations use only the capability ID and skip
compression. Their small differences show run variation.

A burst starts 32 sign operations together with Promise.all. Delay measures
how long a setImmediate queued just before the burst waits to run.
Both compressors run synchronously. On Node 26 with five delegations,
median delay fell from 4.53 to 2.64 ms. This is a local scheduling probe.
It excludes network and verification time and cannot predict server throughput.

| Node | Depth | Before µs | After µs | Reduction % | Burst before ms | Burst after ms | Delay before ms | Delay after ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| v22.24.0 | 0 | 54.92 | 55.21 | -1.40 | 1.69 | 1.65 | 1.70 | 1.67 |
| v22.24.0 | 1 | 103.56 | 66.24 | 36.42 | 3.20 | 2.03 | 3.22 | 2.05 |
| v22.24.0 | 2 | 108.76 | 67.11 | 38.30 | 3.38 | 2.07 | 3.39 | 2.09 |
| v22.24.0 | 5 | 134.89 | 77.28 | 42.73 | 4.21 | 2.44 | 4.23 | 2.45 |
| v24.24.0 | 0 | 52.62 | 52.46 | -0.02 | 1.62 | 1.62 | 1.64 | 1.63 |
| v24.24.0 | 1 | 109.63 | 70.11 | 36.64 | 3.51 | 2.14 | 3.59 | 2.19 |
| v24.24.0 | 2 | 114.69 | 70.77 | 38.29 | 3.69 | 2.25 | 3.71 | 2.27 |
| v24.24.0 | 5 | 143.57 | 81.95 | 43.60 | 4.53 | 2.59 | 4.55 | 2.61 |
| v26.15.0 | 0 | 55.65 | 55.92 | -0.18 | 1.67 | 1.72 | 1.69 | 1.75 |
| v26.15.0 | 1 | 109.27 | 67.05 | 38.64 | 3.36 | 2.12 | 3.38 | 2.13 |
| v26.15.0 | 2 | 113.83 | 69.74 | 38.73 | 3.63 | 2.25 | 3.65 | 2.26 |
| v26.15.0 | 5 | 144.85 | 82.21 | 43.19 | 4.52 | 2.63 | 4.53 | 2.64 |

The native encoder added 1–12 bytes to the Capability-Invocation header values
in these delegated fixtures. Compression may produce different bytes. Each
implementation signs the actual header it sends. After every serial batch
the harness decompresses the last header with pako and compares the JSON
with the original. It also verifies a fresh signed GET per implementation
at every depth using ezcap-express.

## Reproduction

Use a workspace with these checkouts and install dependencies in the first two.

- `ezcap-express` at [e467a94](https://github.com/digitalbazaar/ezcap-express/commit/e467a94c6ef6fe7021320e57f2f65f5c5ef784ef)
- `fork/http-signature-zcap-invoke` at f020555 with 190952b in its history
- `fork/jsonld-benchmarks` containing [the harness](zcap-gzip.cjs)

Run the following from the benchmark directory with the three Node binaries
on the paths indicated, adjusting the runtime paths for your environment.

```sh
set -e
for version in 22.24.0 24.24.0 26.15.0; do
  for run in 1 2 3; do
    "$HOME/.nvm/versions/node/v$version/bin/node" zcap-gzip.cjs
  done
done > results/zcap-gzip.jsonl
node zcap-gzip-summary.cjs
```

Each process creates new Ed25519 keys and a delegation chain. Both versions
share dependencies and sign the same GET using a preconstructed signer.
Order alternates across six warm-up and 14 measured batches of 60 sequential
calls, followed by six warm-up and 30 measured bursts per implementation.
Timings are medians of three process medians. Percentages are medians of
within-process reductions. [Raw samples](results/zcap-gzip.jsonl) list the
baseline first. The [summary script](zcap-gzip-summary.cjs) computes the table.
