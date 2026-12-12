# JSON-LD scoped context benchmarks

Run with Node.js from this directory. Each argument points to a local
jsonld.js checkout with its dependencies installed. The runner has no
additional dependencies.

```sh
node scoped-contexts.js ../jsonld.js
node scoped-contexts.js ../jsonld.js ../jsonld-main
```

The first checkout is the candidate. The optional second checkout is the
reference. For a comparison against main, create a separate worktree once
and install its dependencies using the project's normal setup.

```sh
git -C ../jsonld.js worktree add --detach ../jsonld-main main
(cd ../jsonld-main && npm install)
```

Each document has ten nodes. The table varies the number of filler terms
and the number of nodes using a type-scoped context. The runner checks
the RDF quad count and compares the last output of each batch with the
candidate's initial output.

Times are median microseconds per toRDF call across eleven measured batches
after five warm-up batches. Execution order alternates between checkouts.
A positive reductionPct means the candidate took less time. Use the same
Node.js version and dependency versions for both checkouts.
