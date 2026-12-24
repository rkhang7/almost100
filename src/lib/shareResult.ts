const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/**
 * Checks whether a hostname is a private/local/non-public host that must NEVER
 * appear in shared URLs.
 */
export function isLocalOrPrivateHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (!lower) {
    return true;
  }
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]'
  ) {
    return true;
  }
  const ipv4Match = lower.match(IPV4_REGEX);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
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
  }
  if (lower.startsWith('[fc') || lower.startsWith('[fd') || lower.startsWith('[fe80')) {
    return true;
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
}

/**
 * Builds concise, consistent Vietnamese share text for any Almost100 game.
 * Only appends `shareUrl` when it passes public-origin safety checks.
 */
export function buildSharedResultText(input: SharedResultTextInput): string {
  const lines: string[] = [
    `Almost100 — ${input.gameTitle}`,
    `Tôi đạt ${input.formattedScore}!`,
    input.deviationLine,
  ];
  if (input.challengeContext) {
    lines.push(input.challengeContext);
  }
  lines.push(input.challengePrompt ?? 'Bạn có thể chính xác hơn tôi không?');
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
