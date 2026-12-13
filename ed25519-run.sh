#!/bin/sh
set -eu
for order in 0 1 0 1; do
  for config in optimized released; do
    if [ "$config" = optimized ]; then
      set -- ../jsonld.js ../jsonld-signatures
    else
      set -- node_modules/jsonld node_modules/jsonld-signatures
    fi
    REVERSE=$order node signatures.js --keys "$@" | node -e '
      const data = JSON.parse(require("fs").readFileSync(0));
      console.log(JSON.stringify({config: process.argv[1], ...data}));
    ' "$config"
  done
done
