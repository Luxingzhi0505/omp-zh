#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
src="$root/extensions"
agent="${HOME}/.omp/agent"
dest="$agent/extensions"
legacy="$dest/omp-slash-zh.ts"
backup="$agent/omp-slash-zh.ts.disabled"

mkdir -p "$dest"

if [[ -e "$legacy" || -L "$legacy" ]]; then
  if [[ ! -f "$legacy" && ! -L "$legacy" ]] || [[ -e "$backup" || -L "$backup" ]]; then
    echo "Move $legacy out of the extensions directory before installing." >&2
    exit 1
  fi
fi

mkdir -p "$dest/omp-zh"
cp "$src/omp-zh/pending-native.ts" "$dest/omp-zh/pending-native.ts"
cp "$src/omp-zh/usage.ts" "$dest/omp-zh/usage.ts"

for file in omp-zh.ts omp-zh.{settings,settings-extra,models,agents,agent-activity}.json; do
  cp "$src/$file" "$dest/$file"
  echo "installed $file"
done

if [[ -f "$legacy" || -L "$legacy" ]]; then
  mv -- "$legacy" "$backup"
  echo "Backed up the previous extension at $backup"
fi

echo
echo "Restart Tern or your omp session, then run /omp-zh to verify."
