#!/usr/bin/env bash
set -euo pipefail

# Almost100 atomic rollback script
# Usage: rollback-release.sh [target_release_name] [--dry-run] [--base-dir /var/www/almost100]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib-release-validation.sh
source "$SCRIPT_DIR/lib-release-validation.sh"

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

if ! is_safe_base_dir "$BASE_DIR"; then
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
  CURRENT_TARGET="$(resolve_canonical_dir "$CURRENT_LINK" || true)"
fi

if [[ -n "$TARGET_NAME" ]]; then
  if ! is_safe_release_name "$TARGET_NAME"; then
    echo "ERROR: Invalid release name: '$TARGET_NAME'" >&2
    exit 1
  fi
  TARGET_DIR="$RELEASES_DIR/$TARGET_NAME"
  # Validate explicitly requested target strictly
  validate_release_target_in_dir "$TARGET_DIR" "$RELEASES_DIR" "rollback target"
else
  # Default: pick the most recent VALID release that is not currently active
  mapfile -t RELEASES < <(ls -1dt "$RELEASES_DIR"/*/ 2>/dev/null || true)
  TARGET_DIR=""
  for rel in "${RELEASES[@]}"; do
    candidate="${rel%/}"
    resolved="$(resolve_canonical_dir "$candidate" || true)"
    if [[ -n "$resolved" && "$resolved" != "$CURRENT_TARGET" ]]; then
      if validate_release_target_in_dir "$candidate" "$RELEASES_DIR" "rollback candidate" 2>/dev/null; then
        TARGET_DIR="$resolved"
        break
      fi
    fi
  done
  if [[ -z "$TARGET_DIR" ]]; then
    echo "ERROR: No valid rollback target found." >&2
    exit 1
  fi
fi

echo "[rollback] Current:  ${CURRENT_TARGET:-<none>}"
echo "[rollback] Target:   $TARGET_DIR"

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[rollback] DRY RUN — validated target; no changes made."
  exit 0
fi

TMP_LINK="$BASE_DIR/.current.tmp.$$"
ln -sfn "$TARGET_DIR" "$TMP_LINK"
mv -Tf "$TMP_LINK" "$CURRENT_LINK"

echo "[rollback] Switched current -> $TARGET_DIR"
