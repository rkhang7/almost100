#!/usr/bin/env bash
set -euo pipefail

# Almost100 atomic static release deployer
# Usage: deploy-release.sh <release_source_dir> [--dry-run] [--base-dir /var/www/almost100] [--keep 5]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib-release-validation.sh
source "$SCRIPT_DIR/lib-release-validation.sh"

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

if ! is_safe_base_dir "$BASE_DIR"; then
  echo "ERROR: Unsafe base directory: '$BASE_DIR'" >&2
  exit 1
fi

if [[ ! "$KEEP_RELEASES" =~ ^[0-9]+$ || "$KEEP_RELEASES" -lt 1 ]]; then
  echo "ERROR: Invalid --keep value: '$KEEP_RELEASES' (must be integer >= 1)" >&2
  exit 1
fi

if [[ -z "$SOURCE_DIR" ]]; then
  echo "ERROR: Source directory argument is required." >&2
  exit 1
fi

# Validate source release before doing anything
validate_release_dir "$SOURCE_DIR" "source release"

RELEASES_DIR="$BASE_DIR/releases"
CURRENT_LINK="$BASE_DIR/current"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RELEASE_ID="$TIMESTAMP"
TARGET_DIR="$RELEASES_DIR/$RELEASE_ID"

# Prevent release ID collisions when deploying rapidly
SUFFIX=1
while [[ -e "$TARGET_DIR" || -L "$TARGET_DIR" ]]; do
  RELEASE_ID="${TIMESTAMP}-${SUFFIX}"
  TARGET_DIR="$RELEASES_DIR/$RELEASE_ID"
  SUFFIX=$((SUFFIX + 1))
done

echo "[deploy] Source:  $SOURCE_DIR"
echo "[deploy] Release: $TARGET_DIR"
echo "[deploy] Current: $CURRENT_LINK"
echo "[deploy] Keep:    $KEEP_RELEASES"

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[deploy] DRY RUN — validated source; no changes made."
  exit 0
fi

mkdir -p "$RELEASES_DIR"
cp -a "$SOURCE_DIR" "$TARGET_DIR"

# Re-validate copied release inside releases_dir before switching current
if ! validate_release_target_in_dir "$TARGET_DIR" "$RELEASES_DIR" "staged release"; then
  echo "[deploy] Removing invalid staged release: $TARGET_DIR" >&2
  rm -rf -- "$TARGET_DIR"
  exit 1
fi

# Atomic symlink switch
TMP_LINK="$BASE_DIR/.current.tmp.$$"
ln -sfn "$TARGET_DIR" "$TMP_LINK"
mv -Tf "$TMP_LINK" "$CURRENT_LINK"

ACTIVE_RESOLVED="$(resolve_canonical_dir "$CURRENT_LINK" || true)"
echo "[deploy] Activated release: $TARGET_DIR"

# Prune old releases safely (only inside RELEASES_DIR, keeping at least KEEP_RELEASES,
# and NEVER removing the currently active release).
mapfile -t OLD_RELEASES < <(ls -1dt "$RELEASES_DIR"/*/ 2>/dev/null | tail -n +"$((KEEP_RELEASES + 1))" || true)
for old in "${OLD_RELEASES[@]}"; do
  resolved_old="$(resolve_canonical_dir "${old%/}" || true)"
  if [[ -z "$resolved_old" ]]; then
    continue
  fi
  if [[ "$resolved_old" == "$ACTIVE_RESOLVED" ]]; then
    echo "[deploy] Skipping active release during pruning: $resolved_old"
    continue
  fi
  resolved_releases_dir="$(resolve_canonical_dir "$RELEASES_DIR" || true)"
  if [[ -n "$resolved_releases_dir" && "$resolved_old" == "$resolved_releases_dir/"* && -n "$(basename "$resolved_old")" ]]; then
    echo "[deploy] Pruning old release: $resolved_old"
    rm -rf -- "$resolved_old"
  fi
done

echo "[deploy] Done."
