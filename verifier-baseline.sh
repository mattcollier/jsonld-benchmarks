#!/bin/sh
# Run from the benchmark checkout with both candidate packages installed.
set -eu
dest=$(mktemp -d)
for repo in data-integrity ecdsa-rdfc-2019-cryptosuite; do
  case "$repo" in
    data-integrity) rev=0b468e7 ;;
    *) rev=cdd2f15 ;;
  esac
  mkdir "$dest/$repo"
  git -C "../$repo" archive "$rev" lib package.json test > "$dest/source.tar"
  tar -xf "$dest/source.tar" -C "$dest/$repo"
  ln -s "$(cd "../$repo" && pwd)/node_modules" "$dest/$repo/node_modules"
done
rm "$dest/source.tar"
echo "$dest"
