import { isShareablePublicOrigin } from './shareResult.ts';

export interface ProductionOriginValidation {
  readonly valid: boolean;
  readonly origin: string | null;
  readonly reason: string | null;
}

const PLACEHOLDER_HOST_PATTERNS = [
  /your-domain/i,
  /yourdomain/i,
  /example\.com$/i,
  /\.example$/i,
  /placeholder/i,
  /changeme/i,
];

/**
 * Strictly validates a production site origin.
 * Requires an HTTPS origin with a real public hostname (no localhost,
 * no private IPs, no placeholder domains, no path/query/hash).
 */
export function validateProductionOrigin(
  raw: string | undefined | null,
): ProductionOriginValidation {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return {
      valid: false,
      origin: null,
      reason: 'NEXT_PUBLIC_SITE_ORIGIN is required for production validation.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      origin: null,
      reason: `Invalid URL: "${trimmed}".`,
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      origin: null,
      reason: `Production origin must use https:// (got "${parsed.protocol}").`,
    };
  }

  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    return {
      valid: false,
      origin: null,
      reason: `Production origin must not include a path (got "${parsed.pathname}").`,
    };
  }

  if (parsed.search || parsed.hash) {
    return {
      valid: false,
      origin: null,
      reason: 'Production origin must not include query string or hash.',
    };
  }

  if (PLACEHOLDER_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
    return {
      valid: false,
      origin: null,
      reason: `Placeholder domain "${parsed.hostname}" is not allowed in production.`,
    };
  }

  if (!isShareablePublicOrigin(parsed.origin)) {
    return {
      valid: false,
      origin: null,
      reason: `Origin "${parsed.origin}" is not a valid public origin (localhost/private IP rejected).`,
    };
  }

  return { valid: true, origin: parsed.origin, reason: null };
}

/**
 * Reads the configured production site origin from environment variables.
 * Never invents a production domain and never returns localhost or private IPs.
 */
export function getConfiguredSiteOrigin(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_SITE_ORIGIN ?? process.env.SITE_ORIGIN ?? '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return null;
  }
  if (!isShareablePublicOrigin(trimmed)) {
    return null;
  }
  return trimmed;
}
