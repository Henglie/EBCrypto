#!/bin/sh
# Source-distribution CLI wrapper for POSIX; Node.js (>= 22) is required.

node_exe=
if [ -n "${EBCTF_NODE:-}" ] && [ -x "$EBCTF_NODE" ]; then
  node_exe=$EBCTF_NODE
else
  node_exe=$(command -v node 2>/dev/null || true)
fi
if [ -z "$node_exe" ]; then
  printf '%s\n' 'EBCrypto CLI requires Node.js 22 or newer on PATH.' >&2
  printf '%s\n' '  Install Node.js, or set EBCTF_NODE to the absolute path of node.' >&2
  exit 2
fi

# Resolve PATH symlinks, including targets relative to the link's directory,
# without relying on GNU readlink -f.
self=$0
hops=0
while [ -L "$self" ]; do
  hops=$((hops + 1))
  [ "$hops" -le 40 ] || { printf '%s\n' 'Too many symbolic links resolving EBCrypto CLI.' >&2; exit 2; }
  link=$(readlink -- "$self") || exit 2
  case "$link" in
    /*) self=$link ;;
    *) self=$(dirname -- "$self")/$link ;;
  esac
done
script_dir=$(CDPATH= cd -- "$(dirname -- "$self")" && pwd) || exit 2
cli_path=$script_dir/../mcp/cli.mjs
if [ ! -f "$cli_path" ]; then
  printf '%s\n' 'EBCrypto CLI cannot find mcp/cli.mjs next to this wrapper.' >&2
  printf '%s\n' '  Please re-extract the full package.' >&2
  exit 2
fi

min_major=${EBCTF_MIN_NODE_MAJOR:-22}
case "$min_major" in
  ''|*[!0-9]*)
    printf 'EBCTF_MIN_NODE_MAJOR must be an integer, got "%s".\n' "$min_major" >&2
    exit 2
    ;;
esac

node_ver=$("$node_exe" -v 2>/dev/null || true)
node_major=${node_ver#v}
node_major=${node_major%%.*}
case "$node_major" in
  ''|*[!0-9]*)
    printf 'Cannot parse the Node.js version reported by "%s".\n' "$node_exe" >&2
    exit 2
    ;;
esac
if [ "$node_major" -lt "$min_major" ]; then
  printf 'EBCrypto CLI requires Node.js %s or newer, found major version %s.\n' "$min_major" "$node_major" >&2
  printf '%s\n' '  Upgrade Node.js, or set EBCTF_NODE to a newer node binary.' >&2
  exit 2
fi

# --no-warnings suppresses Node module/experimental stderr notices containing local paths.
exec "$node_exe" --no-warnings "$cli_path" "$@"
