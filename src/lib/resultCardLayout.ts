export const RESULT_CARD_SIZE = 1080;

export const RESULT_CARD_PALETTE = Object.freeze({
  background: '#fff7e8',
  cardBg: '#ffffff',
  ink: '#231a42',
  purple: '#6434dc',
  lilac: '#eee6ff',
  mint: '#41e49e',
  yellow: '#ffc400',
  coral: '#ff6454',
  sky: '#cbe8ff',
  peach: '#ffd1be',
  mutedText: '#574c74',
});

export interface ResultCardLayout {
  readonly width: number;
  readonly height: number;
  readonly outerPadding: number;
  readonly cardX: number;
  readonly cardY: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly cardRadius: number;
  readonly brandY: number;
  readonly badgeY: number;
  readonly illustrationBox: Readonly<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
  readonly scoreY: number;
  readonly feedbackY: number;
  readonly ctaY: number;
  readonly maxTextWidth: number;
}

/**
 * Pure layout specification for the 1080x1080 Almost100 PNG result card.
 */
export function computeResultCardLayout(): ResultCardLayout {
  const size = RESULT_CARD_SIZE;
  const outerPadding = 56;
  const cardWidth = size - outerPadding * 2;
  const cardHeight = size - outerPadding * 2;
  return Object.freeze({
    width: size,
    height: size,
    outerPadding,
    cardX: outerPadding,
    cardY: outerPadding,
    cardWidth,
    cardHeight,
    cardRadius: 48,
    brandY: outerPadding + 84,
    badgeY: outerPadding + 148,
    illustrationBox: Object.freeze({
      x: outerPadding + 160,
      y: outerPadding + 220,
      width: cardWidth - 320,
      height: 310,
    }),
    scoreY: outerPadding + 638,
    feedbackY: outerPadding + 716,
    ctaY: outerPadding + cardHeight - 76,
    maxTextWidth: cardWidth - 112,
  });
}

/**
 * Wraps Vietnamese text into at most `maxLines` lines using an injected
 * `measureTextWidth` callback so it is cleanly unit-testable in Node.
 * Truncates the final line with an ellipsis (`…`) when text overflows.
 */
export function wrapCardText(
  text: string,
  maxWidth: number,
  measureTextWidth: (value: string) => number,
  maxLines = 2,
): readonly string[] {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (!normalized || maxLines <= 0) {
    return Object.freeze([]);
  }
  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (measureTextWidth(candidate) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        lines.push(truncateWithEllipsis(rest, maxWidth, measureTextWidth));
        return Object.freeze(lines);
      }
      current = word;
    }
  }
  if (current) {
    lines.push(truncateWithEllipsis(current, maxWidth, measureTextWidth));
  }
  return Object.freeze(lines);
}

function truncateWithEllipsis(
  text: string,
  maxWidth: number,
  measureTextWidth: (value: string) => number,
): string {
  if (measureTextWidth(text) <= maxWidth) {
    return text;
  }
  const ellipsis = '…';
  let end = text.length;
  while (end > 1 && measureTextWidth(`${text.slice(0, end).trimEnd()}${ellipsis}`) > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, end).trimEnd()}${ellipsis}`;
}
