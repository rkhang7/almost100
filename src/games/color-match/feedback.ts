import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';

export function formatRgbDistance(value: number, locale: 'vi' | 'en' = 'vi'): string {
  const sep = locale === 'en' ? '.' : ',';
  if (!Number.isFinite(value) || value <= 0) {
    return `0${sep}00`;
  }
  if (value < 0.01) {
    return `< 0${sep}01`;
  }
  const fixed = value.toFixed(2);
  return locale === 'en' ? fixed : fixed.replace('.', ',');
}

export function getColorMatchFeedback(
  rawError: number,
  isPerfect: boolean,
  locale: 'vi' | 'en' = 'vi',
): string {
  if (locale === 'en') {
    if (isPerfect && rawError === 0) {
      return 'Exact color match!';
    }
    if (rawError <= 5) {
      return 'Nearly identical! Just a tiny nudge away.';
    }
    if (rawError <= 20) {
      return 'Great color mix! Fine-tune each RGB channel.';
    }
    if (rawError <= 55) {
      return 'Pretty close! Compare brightness and each channel.';
    }
    return 'Still noticeably different. Balance red, green, and blue!';
  }
  if (isPerfect && rawError === 0) {
    return 'Màu sắc trùng khớp tuyệt đối!';
  }
  if (rawError <= 5) {
    return 'Gần như trùng khít! Chỉ lệch một chút rất nhỏ.';
  }
  if (rawError <= 20) {
    return 'Pha màu rất chuẩn! Chỉnh tinh thêm từng kênh RGB nhé.';
  }
  if (rawError <= 55) {
    return 'Khá gần rồi! Quan sát độ sáng và sắc độ từng kênh màu.';
  }
  return 'Hai màu còn khác nhau khá rõ. Hãy cân bằng lại ba kênh đỏ, xanh lá, xanh dương!';
}

export function getShareableColorMatchUrl(
  origin: string | null | undefined,
  locale: 'vi' | 'en' = 'vi',
): string | null {
  return buildShareableGameUrl(origin, `/${locale}/color-match/`);
}

export function buildColorMatchShareText(
  result: GameResult,
  shareUrl: string | null,
  locale: 'vi' | 'en' = 'vi',
): string {
  const formattedScore = formatScoreResult(result);
  if (locale === 'en') {
    const deviationLine = result.isPerfect
      ? 'Exact color match!'
      : `RGB distance: ${formatRgbDistance(result.rawError, 'en')} units`;
    return buildSharedResultText({
      gameTitle: 'Color Match',
      formattedScore: formattedScore.replace(',', '.'),
      deviationLine,
      shareUrl,
      locale: 'en',
    });
  }
  const deviationLine = result.isPerfect
    ? 'Màu sắc trùng khớp tuyệt đối!'
    : `Khoảng cách RGB: ${formatRgbDistance(result.rawError, 'vi')} đơn vị`;
  return buildSharedResultText({
    gameTitle: 'Pha màu',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
