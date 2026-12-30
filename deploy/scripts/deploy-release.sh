#!/usr/bin/env bash
set -euo pipefail

# Almost100 atomic static release deployer
# Usage: deploy-release.sh <release_source_dir> [--dry-run] [--base-dir /var/www/almost100] [--keep 5]

SOURCE_DIR=""
BASE_DIR="/var/www/almost100"
KEEP_RELEASES=5
DRY_RUN=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    --base-dir)
      BASE_DIR="${2:-}"
      shift 2
      ;;
    --keep)
      KEEP_RELEASES="${2:-5}"
      shift 2
      ;;
    -*)
      echo "ERROR: Unknown option: $1" >&2
      exit 1
      ;;
    *)
      if [[ -z "$SOURCE_DIR" ]]; then
        SOURCE_DIR="$1"
      else
        echo "ERROR: Unexpected argument: $1" >&2
        exit 1
      fi
      shift
      ;;
  esac
done

# Validate paths to prevent unsafe operations
if [[ -z "$SOURCE_DIR" || ! -d "$SOURCE_DIR" ]]; then
  echo "ERROR: Source directory does not exist: '$SOURCE_DIR'" >&2
  exit 1
fi

if [[ -z "$BASE_DIR" || "$BASE_DIR" == "/" || "$BASE_DIR" == *".."* ]]; then
  echo "ERROR: Unsafe base directory: '$BASE_DIR'" >&2
  exit 1
fi

# Validate required static export files before activation
for required in "index.html" "en/index.html" "robots.txt" "_next/static"; do
  if [[ ! -e "$SOURCE_DIR/$required" ]]; then
    echo "ERROR: Missing expected export path: $SOURCE_DIR/$required" >&2
    exit 1
  fi
done

RELEASES_DIR="$BASE_DIR/releases"
CURRENT_LINK="$BASE_DIR/current"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_DIR="$RELEASES_DIR/$TIMESTAMP"

echo "[deploy] Source:  $SOURCE_DIR"
echo "[deploy] Release: $TARGET_DIR"
echo "[deploy] Current: $CURRENT_LINK"
echo "[deploy] Keep:    $KEEP_RELEASES"

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[deploy] DRY RUN — no changes made."
  exit 0
fi

mkdir -p "$RELEASES_DIR"
cp -a "$SOURCE_DIR" "$TARGET_DIR"

# Atomic symlink switch
TMP_LINK="$BASE_DIR/.current.tmp.$$"
ln -sfn "$TARGET_DIR" "$TMP_LINK"
mv -Tf "$TMP_LINK" "$CURRENT_LINK"

echo "[deploy] Activated release: $TARGET_DIR"

# Prune old releases safely (only inside RELEASES_DIR, keeping at least KEEP_RELEASES)
mapfile -t OLD_RELEASES < <(ls -1dt "$RELEASES_DIR"/*/ 2>/dev/null | tail -n +"$((KEEP_RELEASES + 1))")
for old in "${OLD_RELEASES[@]}"; do
  # Extra safety guard: ensure path stays inside RELEASES_DIR
  resolved_old="${old%/}"
  if [[ "$resolved_old" == "$RELEASES_DIR/"* && -n "$(basename "$resolved_old")" ]]; then
    echo "[deploy] Pruning old release: $resolved_old"
    rm -rf -- "$resolved_old"
  fi
done

echo "[deploy] Done."
