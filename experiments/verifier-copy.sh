#!/bin/sh
# Run from the benchmark root. Isolate the experimental code from both forks.
set -eu
dest=$(mktemp -d)
for repo in data-integrity ecdsa-rdfc-2019-cryptosuite; do
  mkdir "$dest/$repo"
  cp -R "../$repo/lib" "../$repo/package.json" "$dest/$repo/"
  ln -s "$(cd "../$repo" && pwd)/node_modules" "$dest/$repo/node_modules"
done
patch -s -d "$dest" -p1 < "experiments/${1:-verifier}.patch"
echo "$dest"
