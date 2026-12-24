import { buildShareableGameUrl } from '../../lib/shareResult.ts';

export const FIND_CENTER_CHALLENGE_VERSION = '1';
export const FIND_CENTER_MAX_SEED_LENGTH = 32;
const VALID_SEED_REGEX = /^[A-Za-z0-9_-]+$/;

export type FindCenterChallengeParseResult =
  | Readonly<{ status: 'none' }>
  | Readonly<{ status: 'valid'; version: '1'; seed: string }>
  | Readonly<{ status: 'invalid'; reason: string }>;

/**
 * Strictly parses and validates Find Center friend challenge query parameters.
 * Supported format: `?v=1&seed=<seed>`
 * - Rejects unsupported versions
 * - Rejects duplicate `v` or `seed` params
 * - Rejects empty, oversized (>32 chars), or non-`[A-Za-z0-9_-]` seeds
 * - Ignores any untrusted score or target coordinate params
 */
export function parseFindCenterChallengeQuery(
  search: string | null | undefined,
): FindCenterChallengeParseResult {
  if (!search || typeof search !== 'string') {
    return Object.freeze({ status: 'none' });
  }
  const raw = search.startsWith('?') ? search.slice(1) : search;
  if (!raw.trim()) {
    return Object.freeze({ status: 'none' });
  }

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return Object.freeze({
      status: 'invalid',
      reason: 'Liên kết thử thách không hợp lệ.',
    });
  }

  const versions = params.getAll('v');
  const seeds = params.getAll('seed');

  if (versions.length === 0 && seeds.length === 0) {
    return Object.freeze({ status: 'none' });
  }

  if (versions.length > 1 || seeds.length > 1) {
    return Object.freeze({
      status: 'invalid',
      reason: 'Liên kết thử thách bị trùng tham số.',
    });
  }

  if (versions.length !== 1 || versions[0] !== FIND_CENTER_CHALLENGE_VERSION) {
    return Object.freeze({
      status: 'invalid',
      reason: 'Phiên bản thử thách không được hỗ trợ.',
    });
  }

  const seed = seeds[0] ?? '';
  if (
    seed.length === 0 ||
    seed.length > FIND_CENTER_MAX_SEED_LENGTH ||
    !VALID_SEED_REGEX.test(seed)
  ) {
    return Object.freeze({
      status: 'invalid',
      reason: 'Mã đề thử thách không hợp lệ.',
    });
  }

  return Object.freeze({
    status: 'valid',
    version: '1',
    seed,
  });
}

/**
 * Builds the relative deterministic challenge path for Find Center.
 * Never includes target coordinates or user-provided scores.
 */
export function buildFindCenterChallengePath(seed: string | number): string {
  const normalized = String(seed).trim();
  if (
    normalized.length === 0 ||
    normalized.length > FIND_CENTER_MAX_SEED_LENGTH ||
    !VALID_SEED_REGEX.test(normalized)
  ) {
    throw new RangeError('Invalid challenge seed');
  }
  return `/vi/find-center/?v=${FIND_CENTER_CHALLENGE_VERSION}&seed=${encodeURIComponent(normalized)}`;
}

/**
 * Builds an absolute shareable challenge URL when running on a safe public origin.
 * Returns `null` on localhost, private LAN, or invalid origins.
 */
export function buildFindCenterChallengeUrl(
  origin: string | null | undefined,
  seed: string | number,
): string | null {
  const normalized = String(seed).trim();
  if (
    normalized.length === 0 ||
    normalized.length > FIND_CENTER_MAX_SEED_LENGTH ||
    !VALID_SEED_REGEX.test(normalized)
  ) {
    return null;
  }
  return buildShareableGameUrl(origin, '/vi/find-center/', {
    v: FIND_CENTER_CHALLENGE_VERSION,
    seed: normalized,
  });
}
