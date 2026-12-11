#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
src="$root/extensions"
dest="${HOME}/.omp/agent/extensions"

mkdir -p "$dest"

for file in omp-slash-zh.ts omp-slash-zh.{settings,settings-extra,models,agents,agent-activity}.json; do
  cp "$src/$file" "$dest/$file"
  echo "installed $file"
done

echo
echo "Restart Tern or your omp session, then run /slash-zh to verify."
