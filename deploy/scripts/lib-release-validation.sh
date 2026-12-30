#!/usr/bin/env bash
# Shared validation helpers for Almost100 release deployment and rollback.
# Sourced by deploy-release.sh and rollback-release.sh.

is_safe_base_dir() {
  local base_dir="${1:-}"
  if [[ -z "$base_dir" || "$base_dir" == "/" || "$base_dir" == *".."* ]]; then
    return 1
  fi
  return 0
}

is_safe_release_name() {
  local name="${1:-}"
  if [[ -z "$name" || "$name" == "." || "$name" == ".." || "$name" == *"/"* || "$name" == *".."* ]]; then
    return 1
  fi
  return 0
}

# Resolves canonical path without failing silently on broken symlinks.
resolve_canonical_dir() {
  local path="${1:-}"
  if [[ -z "$path" ]]; then
    return 1
  fi
  readlink -f -- "$path" 2>/dev/null
}

# Validates that a directory is a real, complete Almost100 static release.
# Returns 0 if valid, 1 otherwise (with an error message on stderr).
validate_release_dir() {
  local dir="${1:-}"
  local label="${2:-release}"

  if [[ -z "$dir" ]]; then
    echo "ERROR: Invalid empty path for $label." >&2
    return 1
  fi

  if [[ -L "$dir" ]]; then
    echo "ERROR: $label must be a real directory, not a symlink: '$dir'" >&2
    return 1
  fi

  if [[ ! -d "$dir" ]]; then
    echo "ERROR: $label directory does not exist: '$dir'" >&2
    return 1
  fi

  local required_files=(
    "index.html"
    "en/index.html"
    "robots.txt"
    "sitemap.xml"
  )
  for f in "${required_files[@]}"; do
    if [[ ! -f "$dir/$f" || ! -s "$dir/$f" ]]; then
      echo "ERROR: Missing or empty required file in $label: $dir/$f" >&2
      return 1
    fi
  done

  if [[ ! -d "$dir/_next/static" ]]; then
    echo "ERROR: Missing required static assets directory in $label: $dir/_next/static" >&2
    return 1
  fi

  if [[ -z "$(find "$dir/_next/static" -type f -print -quit 2>/dev/null || true)" ]]; then
    echo "ERROR: Static assets directory is empty in $label: $dir/_next/static" >&2
    return 1
  fi

  return 0
}

# Validates that a rollback/release target is a real directory strictly inside releases_dir
# and passes all release completeness checks.
validate_release_target_in_dir() {
  local target_dir="${1:-}"
  local releases_dir="${2:-}"
  local label="${3:-rollback target}"

  if [[ -L "$target_dir" ]]; then
    echo "ERROR: $label must not be a symlink: '$target_dir'" >&2
    return 1
  fi

  if [[ ! -d "$target_dir" ]]; then
    echo "ERROR: $label directory does not exist: '$target_dir'" >&2
    return 1
  fi

  local resolved_releases resolved_target
  resolved_releases="$(resolve_canonical_dir "$releases_dir" || true)"
  resolved_target="$(resolve_canonical_dir "$target_dir" || true)"

  if [[ -z "$resolved_releases" || -z "$resolved_target" ]]; then
    echo "ERROR: Could not resolve canonical path for $label: '$target_dir'" >&2
    return 1
  fi

  if [[ "$resolved_target" == "$resolved_releases" || "$resolved_target" != "$resolved_releases/"* ]]; then
    echo "ERROR: $label resolves outside releases directory: '$resolved_target' (releases: '$resolved_releases')" >&2
    return 1
  fi

  validate_release_dir "$resolved_target" "$label"
}
