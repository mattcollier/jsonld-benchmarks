#!/bin/sh
set -eu
for order in 0 1 0 1; do
  for config in optimized released; do
    if [ "$config" = optimized ]; then
      set -- ../jsonld.js ../jsonld-signatures
    else
      set -- node_modules/jsonld node_modules/jsonld-signatures
    fi
    CONFIG=$config REVERSE=$order node base58.js --base58 "$@"
  done
done
