import { isShareablePublicOrigin } from './shareResult.ts';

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
