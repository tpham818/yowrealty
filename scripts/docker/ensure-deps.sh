#!/bin/sh
# Keep the shared node_modules Docker volume in sync with package-lock.json.
#
# `node_modules` is a named volume (not the host bind mount), so a dependency
# added to package.json will not appear in the running app until the volume is
# refreshed. This script runs as a one-shot Compose service before the app and
# migrations start. It is a fast no-op when the lockfile is unchanged and runs
# `npm ci` when it is not.
set -eu

lock=/app/package-lock.json
stamp=/app/node_modules/.yow-package-lock.sha256

if [ ! -f "$lock" ]; then
  echo "package-lock.json not found at $lock." >&2
  exit 1
fi

hash_of_lock() {
  node -e "const c=require('node:crypto');const f=require('node:fs');process.stdout.write(c.createHash('sha256').update(f.readFileSync('/app/package-lock.json')).digest('hex'))"
}

current=$(hash_of_lock)
recorded=""

if [ -f "$stamp" ]; then
  recorded=$(cat "$stamp")
fi

if [ ! -d /app/node_modules ] || [ "$current" != "$recorded" ]; then
  echo "package-lock.json changed or node_modules is empty; running npm ci..."
  npm ci --no-audit --no-fund
  printf '%s' "$current" > "$stamp"
else
  echo "node_modules is in sync with package-lock.json."
fi
