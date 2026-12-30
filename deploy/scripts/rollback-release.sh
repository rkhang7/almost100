#!/usr/bin/env bash
set -euo pipefail

# Almost100 atomic rollback script
# Usage: rollback-release.sh [target_release_name] [--dry-run] [--base-dir /var/www/almost100]

BASE_DIR="/var/www/almost100"
TARGET_NAME=""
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
    -*)
      echo "ERROR: Unknown option: $1" >&2
      exit 1
      ;;
    *)
      if [[ -z "$TARGET_NAME" ]]; then
        TARGET_NAME="$1"
      else
        echo "ERROR: Unexpected argument: $1" >&2
        exit 1
      fi
      shift
      ;;
  esac
done

if [[ -z "$BASE_DIR" || "$BASE_DIR" == "/" || "$BASE_DIR" == *".."* ]]; then
  echo "ERROR: Unsafe base directory: '$BASE_DIR'" >&2
  exit 1
fi

RELEASES_DIR="$BASE_DIR/releases"
CURRENT_LINK="$BASE_DIR/current"

if [[ ! -d "$RELEASES_DIR" ]]; then
  echo "ERROR: Releases directory not found: $RELEASES_DIR" >&2
  exit 1
fi

CURRENT_TARGET=""
if [[ -L "$CURRENT_LINK" ]]; then
  CURRENT_TARGET="$(readlink -f "$CURRENT_LINK" || true)"
fi

if [[ -n "$TARGET_NAME" ]]; then
  if [[ "$TARGET_NAME" == *"/"* || "$TARGET_NAME" == *".."* ]]; then
    echo "ERROR: Invalid release name: '$TARGET_NAME'" >&2
    exit 1
  fi
  TARGET_DIR="$RELEASES_DIR/$TARGET_NAME"
else
  # Default: pick the most recent release that is not currently active
  mapfile -t RELEASES < <(ls -1dt "$RELEASES_DIR"/*/ 2>/dev/null || true)
  TARGET_DIR=""
  for rel in "${RELEASES[@]}"; do
    resolved="${rel%/}"
    if [[ "$resolved" != "$CURRENT_TARGET" ]]; then
      TARGET_DIR="$resolved"
      break
    fi
  done
fi

if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "ERROR: No valid rollback target found." >&2
  exit 1
fi

echo "[rollback] Current:  ${CURRENT_TARGET:-<none>}"
echo "[rollback] Target:   $TARGET_DIR"

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[rollback] DRY RUN — no changes made."
  exit 0
fi

TMP_LINK="$BASE_DIR/.current.tmp.$$"
ln -sfn "$TARGET_DIR" "$TMP_LINK"
mv -Tf "$TMP_LINK" "$CURRENT_LINK"

echo "[rollback] Switched current -> $TARGET_DIR"
