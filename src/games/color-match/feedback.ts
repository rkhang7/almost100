import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';

export function formatRgbDistance(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '0,00';
  }
  if (value < 0.01) {
    return '< 0,01';
  }
  return value.toFixed(2).replace('.', ',');
}

export function getColorMatchFeedback(rawError: number, isPerfect: boolean): string {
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
): string | null {
  return buildShareableGameUrl(origin, '/vi/color-match/');
}

export function buildColorMatchShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const deviationLine = result.isPerfect
    ? 'Màu sắc trùng khớp tuyệt đối!'
    : `Khoảng cách RGB: ${formatRgbDistance(result.rawError)} đơn vị`;
  return buildSharedResultText({
    gameTitle: 'Pha màu',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
