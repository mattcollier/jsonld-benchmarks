# JSON-LD scoped context benchmarks

Run from this directory with Node.js and npm. No jsonld.js checkout is required.

```sh
npm install
npm run benchmark
```

npm installs two GitHub snapshots side by side in `node_modules`.
Both report version `9.0.1-0`, so the URLs in `package.json` pin the commits.

| Package | Revision | Result |
| --- | --- | --- |
| jsonld-candidate | mattcollier/jsonld.js performance branch at 51423c4 | currentUs |
| jsonld-reference | digitalbazaar/jsonld.js main at 7a93609 | referenceUs |

To benchmark a newer commit, replace the corresponding SHA in
`package.json` and rerun `npm install`. Branch updates do not change the pins.

## Local development

Passing paths overrides the installed packages. Use one path to time a
single checkout or two to compare candidate and reference, in that order.
Each checkout needs its own dependencies installed.

```sh
node scoped-contexts.js ../jsonld.js
node scoped-contexts.js ../jsonld.js ../jsonld-main
```

## Results

Each document has ten nodes. The table varies the number of filler terms
and the number of nodes using a type-scoped context. The runner checks
the RDF quad count and compares the last output of each batch with the
candidate's initial output.

Times are median microseconds per toRDF call across eleven measured batches
after five warm-up batches. Execution order alternates between checkouts.
A positive reductionPct means the candidate took less time. Use the same
Node.js version and dependency versions for both checkouts.
