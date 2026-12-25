import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';

export function formatAreaPercent(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

export function formatAreaDiffPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '0,00%';
  }
  if (value < 0.01) {
    return '< 0,01%';
  }
  return `${value.toFixed(2).replace('.', ',')}%`;
}

export function getSplitInHalfFeedback(
  isExactEqual: boolean,
  diffPercent: number,
): string {
  if (isExactEqual) {
    return 'Chia đôi hoàn hảo tuyệt đối!';
  }
  if (diffPercent <= 1) {
    return 'Gần như hoàn hảo! Hai phần gần bằng nhau.';
  }
  if (diffPercent <= 5) {
    return 'Rất gần rồi! Chỉnh đường cắt thêm chút nữa.';
  }
  if (diffPercent <= 15) {
    return 'Khá tốt! Quan sát phần lớn hơn để dịch đường cắt.';
  }
  return 'Hai phần còn lệch nhiều. Thử ước lượng trọng tâm hình nhé!';
}

export function getShareableSplitInHalfUrl(
  origin: string | null | undefined,
): string | null {
  return buildShareableGameUrl(origin, '/vi/split-in-half/');
}

export function buildSplitInHalfShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const diffPercent =
    result.scale > 0 ? (result.rawError / result.scale) * 100 : 0;
  const deviationLine = result.isPerfect
    ? 'Hai phần bằng nhau chính xác 50,0% / 50,0%.'
    : `Độ lệch diện tích: ${diffPercent.toFixed(2).replace('.', ',')}%`;
  return buildSharedResultText({
    gameTitle: 'Chia đôi hình',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
