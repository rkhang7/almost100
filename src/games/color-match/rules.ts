import { calculateScore } from '../../core/scoring/index.ts';
import type { RgbColor } from './challenge.ts';

export const COLOR_MATCH_CHANNEL_MIN = 0;
export const COLOR_MATCH_CHANNEL_MAX = 255;
export const COLOR_MATCH_SCALE = 255 * Math.sqrt(3);

export interface ChannelDiff {
  readonly channel: 'r' | 'g' | 'b';
  readonly label: string;
  readonly target: number;
  readonly selected: number;
  /** `selected - target`. Negative means increase; positive means decrease. */
  readonly delta: number;
  readonly correctionText: string;
}

export interface ColorMatchEvaluation {
  readonly target: RgbColor;
  readonly selected: RgbColor;
  readonly dR: number;
  readonly dG: number;
  readonly dB: number;
  /** Euclidean distance in integer sRGB space. */
  readonly rawError: number;
  /** `255 * sqrt(3)`. */
  readonly scale: number;
  readonly score: number;
  readonly isPerfect: boolean;
  readonly targetHex: string;
  readonly selectedHex: string;
  readonly channelDiffs: readonly [ChannelDiff, ChannelDiff, ChannelDiff];
}

export function isValidRgbChannel(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= COLOR_MATCH_CHANNEL_MIN &&
    value <= COLOR_MATCH_CHANNEL_MAX
  );
}

export function assertValidRgbColor(color: RgbColor, label = 'color'): void {
  if (!color || typeof color !== 'object') {
    throw new TypeError(`${label} must be an RGB object`);
  }
  if (!isValidRgbChannel(color.r)) {
    throw new RangeError(`${label}.r must be an integer in [0, 255]`);
  }
  if (!isValidRgbChannel(color.g)) {
    throw new RangeError(`${label}.g must be an integer in [0, 255]`);
  }
  if (!isValidRgbChannel(color.b)) {
    throw new RangeError(`${label}.b must be an integer in [0, 255]`);
  }
}

export function rgbToHex(color: RgbColor): string {
  assertValidRgbColor(color);
  const toHex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

export function rgbToCss(color: RgbColor): string {
  assertValidRgbColor(color);
  return `rgb(${color.r}, ${color.g}, ${color.b})`;
}

/**
 * Computes WCAG relative luminance to pick high-contrast text on any swatch.
 */
export function getReadableTextColor(color: RgbColor): '#231a42' | '#ffffff' {
  const linearize = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum =
    0.2126 * linearize(color.r) +
    0.7152 * linearize(color.g) +
    0.0722 * linearize(color.b);
  return lum > 0.35 ? '#231a42' : '#ffffff';
}

function buildChannelDiff(
  channel: 'r' | 'g' | 'b',
  label: string,
  target: number,
  selected: number,
): ChannelDiff {
  const delta = selected - target;
  let correctionText: string;
  if (delta === 0) {
    correctionText = `Kênh ${label} đã chính xác.`;
  } else if (delta < 0) {
    correctionText = `Tăng ${label} ${Math.abs(delta)} đơn vị.`;
  } else {
    correctionText = `Giảm ${label} ${delta} đơn vị.`;
  }
  return Object.freeze({
    channel,
    label,
    target,
    selected,
    delta,
    correctionText,
  });
}

export function formatChannelLabel(
  channel: 'r' | 'g' | 'b',
  locale: 'vi' | 'en',
): string {
  if (locale === 'en') {
    if (channel === 'r') return 'Red (R)';
    if (channel === 'g') return 'Green (G)';
    return 'Blue (B)';
  }
  if (channel === 'r') return 'Đỏ';
  if (channel === 'g') return 'Xanh lá';
  return 'Xanh dương';
}

export function formatChannelCorrection(
  diff: Pick<ChannelDiff, 'channel' | 'delta'>,
  locale: 'vi' | 'en',
): string {
  const absDelta = Math.abs(diff.delta);
  if (locale === 'en') {
    const label = formatChannelLabel(diff.channel, 'en');
    if (diff.delta === 0) return `Channel ${label} is exact.`;
    if (diff.delta < 0) {
      return `Increase ${label} by ${absDelta} ${absDelta === 1 ? 'unit' : 'units'}.`;
    }
    return `Decrease ${label} by ${absDelta} ${absDelta === 1 ? 'unit' : 'units'}.`;
  }
  const viLabel =
    diff.channel === 'r' ? 'đỏ' : diff.channel === 'g' ? 'xanh lá' : 'xanh dương';
  if (diff.delta === 0) return `Kênh ${viLabel} đã chính xác.`;
  if (diff.delta < 0) return `Tăng ${viLabel} ${absDelta} đơn vị.`;
  return `Giảm ${viLabel} ${absDelta} đơn vị.`;
}

/**
 * Evaluates a player's sRGB color selection against the target color.
 * Formula (approved PRD):
 * - E = sqrt((sR - tR)^2 + (sG - tG)^2 + (sB - tB)^2)
 * - S = 255 * sqrt(3)
 * Exact perfect requires `sR === tR && sG === tG && sB === tB`.
 */
export function evaluateColorMatch(
  target: RgbColor,
  selected: RgbColor,
): ColorMatchEvaluation {
  assertValidRgbColor(target, 'target');
  assertValidRgbColor(selected, 'selected');

  const dR = selected.r - target.r;
  const dG = selected.g - target.g;
  const dB = selected.b - target.b;
  const sqDist = dR * dR + dG * dG + dB * dB;
  const isPerfect = sqDist === 0;
  const rawError = isPerfect ? 0 : Math.sqrt(sqDist);

  const scoreResult = calculateScore({
    rawError,
    scale: COLOR_MATCH_SCALE,
  });

  const channelDiffs = Object.freeze([
    buildChannelDiff('r', 'đỏ', target.r, selected.r),
    buildChannelDiff('g', 'xanh lá', target.g, selected.g),
    buildChannelDiff('b', 'xanh dương', target.b, selected.b),
  ]) as readonly [ChannelDiff, ChannelDiff, ChannelDiff];

  return Object.freeze({
    target: Object.freeze({ ...target }),
    selected: Object.freeze({ ...selected }),
    dR,
    dG,
    dB,
    rawError,
    scale: COLOR_MATCH_SCALE,
    score: scoreResult.score,
    isPerfect,
    targetHex: rgbToHex(target),
    selectedHex: rgbToHex(selected),
    channelDiffs,
  });
}
