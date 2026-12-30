#!/usr/bin/env bash
set -euo pipefail

# Automated isolated test suite for Almost100 deploy & rollback scripts.
# Runs entirely inside a temporary directory and never connects to a real VPS.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_SCRIPT="$REPO_ROOT/deploy/scripts/deploy-release.sh"
ROLLBACK_SCRIPT="$REPO_ROOT/deploy/scripts/rollback-release.sh"

TMP_ROOT="$(mktemp -d)"
trap 'rm -rf -- "$TMP_ROOT"' EXIT

PASS_COUNT=0
FAIL_COUNT=0

pass() {
  echo "PASS: $1"
  PASS_COUNT=$((PASS_COUNT + 1))
}

fail() {
  echo "FAIL: $1" >&2
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

make_valid_release() {
  local dir="$1"
  local marker="${2:-release}"
  mkdir -p "$dir/en" "$dir/_next/static/chunks"
  printf '<!doctype html><html><body>%s</body></html>\n' "$marker" > "$dir/index.html"
  printf '<!doctype html><html><body>%s-en</body></html>\n' "$marker" > "$dir/en/index.html"
  printf 'User-agent: *\nAllow: /\n' > "$dir/robots.txt"
  printf '<?xml version="1.0"?><urlset></urlset>\n' > "$dir/sitemap.xml"
  printf 'console.log("%s");\n' "$marker" > "$dir/_next/static/chunks/app.js"
}

assert_eq() {
  local actual="$1"
  local expected="$2"
  local label="$3"
  if [[ "$actual" == "$expected" ]]; then
    pass "$label"
  else
    fail "$label (expected='$expected', actual='$actual')"
  fi
}

assert_fails() {
  local label="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    fail "$label (expected non-zero exit)"
  else
    pass "$label"
  fi
}

# Setup fixtures
BASE_DIR="$TMP_ROOT/site"
SRC_A="$TMP_ROOT/src-a"
SRC_B="$TMP_ROOT/src-b"
SRC_EMPTY="$TMP_ROOT/src-empty"
SRC_NO_INDEX="$TMP_ROOT/src-no-index"
SRC_NO_STATIC="$TMP_ROOT/src-no-static"
OUTSIDE_DIR="$TMP_ROOT/outside-release"

make_valid_release "$SRC_A" "release-A"
make_valid_release "$SRC_B" "release-B"
mkdir -p "$SRC_EMPTY"
make_valid_release "$SRC_NO_INDEX" "no-index"
rm -f "$SRC_NO_INDEX/index.html"
make_valid_release "$SRC_NO_STATIC" "no-static"
rm -rf "$SRC_NO_STATIC/_next/static"
make_valid_release "$OUTSIDE_DIR" "outside"

# 1. Dry-run deploy must not create current or releases
bash "$DEPLOY_SCRIPT" "$SRC_A" --base-dir "$BASE_DIR" --dry-run >/dev/null
if [[ ! -e "$BASE_DIR/current" && ! -d "$BASE_DIR/releases" ]]; then
  pass "dry-run deploy makes no changes"
else
  fail "dry-run deploy modified filesystem"
fi

# 2. Successful deployment A
bash "$DEPLOY_SCRIPT" "$SRC_A" --base-dir "$BASE_DIR" >/dev/null
ACTIVE_A="$(readlink -f "$BASE_DIR/current")"
assert_eq "$(grep -o 'release-A' "$ACTIVE_A/index.html")" "release-A" "deploy A activates release-A"

# 3. Successful deployment B (rapid back-to-back tests collision protection)
bash "$DEPLOY_SCRIPT" "$SRC_B" --base-dir "$BASE_DIR" >/dev/null
ACTIVE_B="$(readlink -f "$BASE_DIR/current")"
if [[ "$ACTIVE_A" != "$ACTIVE_B" ]]; then
  pass "deploy B creates distinct release ID (no collision)"
else
  fail "deploy B collided with release A"
fi
assert_eq "$(grep -o 'release-B' "$ACTIVE_B/index.html")" "release-B" "deploy B activates release-B"

# 4. Failed deployments preserve current release
assert_fails "deploy rejects empty directory" bash "$DEPLOY_SCRIPT" "$SRC_EMPTY" --base-dir "$BASE_DIR"
assert_fails "deploy rejects missing index.html" bash "$DEPLOY_SCRIPT" "$SRC_NO_INDEX" --base-dir "$BASE_DIR"
assert_fails "deploy rejects missing _next/static" bash "$DEPLOY_SCRIPT" "$SRC_NO_STATIC" --base-dir "$BASE_DIR"
assert_fails "deploy rejects unsafe base dir /" bash "$DEPLOY_SCRIPT" "$SRC_A" --base-dir "/"
assert_fails "deploy rejects traversal base dir" bash "$DEPLOY_SCRIPT" "$SRC_A" --base-dir "$BASE_DIR/../evil"
assert_eq "$(readlink -f "$BASE_DIR/current")" "$ACTIVE_B" "failed deployments preserve active release B"

# 5. Rollback dry-run makes no changes
REL_A_NAME="$(basename "$ACTIVE_A")"
bash "$ROLLBACK_SCRIPT" "$REL_A_NAME" --base-dir "$BASE_DIR" --dry-run >/dev/null
assert_eq "$(readlink -f "$BASE_DIR/current")" "$ACTIVE_B" "rollback dry-run preserves active release B"

# 6. Rollback B to A succeeds
bash "$ROLLBACK_SCRIPT" "$REL_A_NAME" --base-dir "$BASE_DIR" >/dev/null
assert_eq "$(readlink -f "$BASE_DIR/current")" "$ACTIVE_A" "rollback B to A activates release A"

# 7. Rollback rejects empty directory, missing files, invalid names, and symlinks
mkdir -p "$BASE_DIR/releases/empty-rel"
assert_fails "rollback rejects empty directory" bash "$ROLLBACK_SCRIPT" "empty-rel" --base-dir "$BASE_DIR"

assert_fails "rollback rejects path traversal name" bash "$ROLLBACK_SCRIPT" "../outside-release" --base-dir "$BASE_DIR"
assert_fails "rollback rejects slash in release name" bash "$ROLLBACK_SCRIPT" "foo/bar" --base-dir "$BASE_DIR"

ln -s "$OUTSIDE_DIR" "$BASE_DIR/releases/evil-symlink"
assert_fails "rollback rejects symlink pointing outside releases" bash "$ROLLBACK_SCRIPT" "evil-symlink" --base-dir "$BASE_DIR"

ln -s "$BASE_DIR/releases/does-not-exist" "$BASE_DIR/releases/broken-symlink"
assert_fails "rollback rejects broken symlink" bash "$ROLLBACK_SCRIPT" "broken-symlink" --base-dir "$BASE_DIR"

assert_eq "$(readlink -f "$BASE_DIR/current")" "$ACTIVE_A" "rejected rollbacks preserve active release A"

# 8. Retention safety: active release is never pruned
make_valid_release "$TMP_ROOT/src-c" "release-C"
make_valid_release "$TMP_ROOT/src-d" "release-D"
# Re-activate A as current, then deploy C with --keep 1 (A is still checked indirectly via active guard)
# Note: after deploy C, C becomes active. To explicitly test active guard when an older release is active,
# we verify C (the active release) survives --keep 1 alongside earlier releases.
bash "$DEPLOY_SCRIPT" "$TMP_ROOT/src-c" --base-dir "$BASE_DIR" --keep 1 >/dev/null
ACTIVE_C="$(readlink -f "$BASE_DIR/current")"
if [[ -d "$ACTIVE_C" && -s "$ACTIVE_C/index.html" ]]; then
  pass "retention preserves active release with --keep 1"
else
  fail "retention removed active release"
fi

echo ""
echo "Deploy script tests: $PASS_COUNT passed, $FAIL_COUNT failed."
if [[ "$FAIL_COUNT" -ne 0 ]]; then
  exit 1
fi
