const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateOrLocalIpv4Octets(a: number, b: number, c: number, d: number): boolean {
  if (
    !Number.isInteger(a) || a < 0 || a > 255 ||
    !Number.isInteger(b) || b < 0 || b > 255 ||
    !Number.isInteger(c) || c < 0 || c > 255 ||
    !Number.isInteger(d) || d < 0 || d > 255
  ) {
    return true;
  }
  if (a === 127 || a === 10 || a === 0) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 169 && b === 254) {
    return true;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return true;
  }
  return false;
}

/**
 * Checks whether a hostname is a private/local/non-public host that must NEVER
 * appear in shared URLs.
 */
export function isLocalOrPrivateHostname(hostname: string): boolean {
  let normalized = hostname.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  // Strip trailing dots (e.g., "localhost.")
  normalized = normalized.replace(/\.+$/, '');
  if (!normalized) {
    return true;
  }

  // Strip IPv6 brackets
  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    normalized = normalized.slice(1, -1);
  }
  if (!normalized) {
    return true;
  }

  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal') ||
    normalized.endsWith('.lan') ||
    normalized.endsWith('.home') ||
    normalized.endsWith('.home.arpa') ||
    normalized.endsWith('.localdomain')
  ) {
    return true;
  }

  // Single-label hostnames (no dot and not an IPv6 literal)
  if (!normalized.includes('.') && !normalized.includes(':')) {
    return true;
  }

  // IPv4 literal check
  const ipv4Match = normalized.match(IPV4_REGEX);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    const c = Number(ipv4Match[3]);
    const d = Number(ipv4Match[4]);
    return isPrivateOrLocalIpv4Octets(a, b, c, d);
  }

  // IPv6 literal checks
  if (normalized.includes(':')) {
    if (
      normalized === '::' ||
      normalized === '::1' ||
      normalized === '0:0:0:0:0:0:0:1' ||
      normalized === '0:0:0:0:0:0:0:0'
    ) {
      return true;
    }

    // Unique Local Addresses (fc00::/7)
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }

    // Link-local addresses (fe80::/10)
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }

    // IPv4-mapped IPv6 dotted form: ::ffff:a.b.c.d (or 0:0:0:0:0:ffff:a.b.c.d)
    const mappedDotted = normalized.match(
      /^(?:::ffff:|0:0:0:0:0:ffff:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/,
    );
    if (mappedDotted) {
      return isPrivateOrLocalIpv4Octets(
        Number(mappedDotted[1]),
        Number(mappedDotted[2]),
        Number(mappedDotted[3]),
        Number(mappedDotted[4]),
      );
    }

    // IPv4-mapped IPv6 hex-pair form: ::ffff:xxxx:yyyy
    const mappedHex = normalized.match(
      /^(?:::ffff:|0:0:0:0:0:ffff:)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/,
    );
    if (mappedHex) {
      const hi = Number.parseInt(mappedHex[1], 16);
      const lo = Number.parseInt(mappedHex[2], 16);
      return isPrivateOrLocalIpv4Octets(
        (hi >> 8) & 0xff,
        hi & 0xff,
        (lo >> 8) & 0xff,
        lo & 0xff,
      );
    }
  }

  return false;
}

/**
 * Validates that an origin is safe for public sharing (http/https only, no
 * credentials, no localhost, no private LAN IP, no file: protocol).
 */
export function isShareablePublicOrigin(origin: string | null | undefined): boolean {
  if (!origin || typeof origin !== 'string') {
    return false;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    if (isLocalOrPrivateHostname(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Builds a shareable public URL for a game route when running on a valid public
 * origin. Returns `null` on localhost, private LAN, or invalid origins.
 */
export function buildShareableGameUrl(
  origin: string | null | undefined,
  pathname: string,
  searchParams?: Readonly<Record<string, string>>,
): string | null {
  if (!isShareablePublicOrigin(origin)) {
    return null;
  }
  try {
    const base = new URL(pathname, origin as string);
    if (base.username || base.password) {
      return null;
    }
    if (isLocalOrPrivateHostname(base.hostname)) {
      return null;
    }
    if (searchParams) {
      for (const [key, value] of Object.entries(searchParams)) {
        base.searchParams.set(key, value);
      }
    }
    return base.toString();
  } catch {
    return null;
  }
}

export interface SharedResultTextInput {
  readonly gameTitle: string;
  readonly formattedScore: string;
  readonly deviationLine: string;
  readonly challengeContext?: string | null;
  readonly challengePrompt?: string;
  readonly shareUrl?: string | null;
  readonly locale?: 'vi' | 'en';
}

/**
 * Builds concise, consistent localized share text for any Almost100 game.
 * Only appends `shareUrl` when it passes public-origin safety checks.
 */
export function buildSharedResultText(input: SharedResultTextInput): string {
  const isEn = input.locale === 'en';
  const lines: string[] = [
    `Almost100 — ${input.gameTitle}`,
    isEn ? `I scored ${input.formattedScore}!` : `Tôi đạt ${input.formattedScore}!`,
    input.deviationLine,
  ];
  if (input.challengeContext) {
    lines.push(input.challengeContext);
  }
  lines.push(
    input.challengePrompt ??
      (isEn
        ? 'Can you be more accurate than me?'
        : 'Bạn có thể chính xác hơn tôi không?'),
  );
  if (input.shareUrl && isShareablePublicOrigin(input.shareUrl)) {
    lines.push(input.shareUrl);
  }
  return lines.join('\n');
}

export type NativeShareOutcome = 'shared' | 'cancelled' | 'unsupported' | 'failed';

/**
 * Attempts to share text via the Web Share API (`navigator.share`).
 * Handles user cancellation (`AbortError`) gracefully without throwing.
 */
export async function shareViaNativeApi(payload: {
  readonly title: string;
  readonly text: string;
  readonly url?: string | null;
}): Promise<NativeShareOutcome> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  try {
    const shareData: ShareData = {
      title: payload.title,
      text: payload.text,
    };
    if (payload.url && isShareablePublicOrigin(payload.url)) {
      shareData.url = payload.url;
    }
    await navigator.share(shareData);
    return 'shared';
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'name' in error &&
      (error as { name?: unknown }).name === 'AbortError'
    ) {
      return 'cancelled';
    }
    return 'failed';
  }
}

/**
 * Attempts to share a PNG file via the Web Share API (`navigator.canShare({ files })`).
 */
export async function shareFileViaNativeApi(
  blob: Blob,
  filename: string,
  title: string,
  text: string,
): Promise<NativeShareOutcome> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return 'unsupported';
  }
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    if (!navigator.canShare({ files: [file] })) {
      return 'unsupported';
    }
    await navigator.share({ title, text, files: [file] });
    return 'shared';
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'name' in error &&
      (error as { name?: unknown }).name === 'AbortError'
    ) {
      return 'cancelled';
    }
    return 'failed';
  }
}
