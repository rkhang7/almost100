import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';
import { formatVolumePercent } from './challenge.ts';

export function formatPercentagePointDiff(errorUnits: number): string {
  const pp = Math.abs(errorUnits) / 10;
  if (pp === 0) return '0%';
  return `${pp.toFixed(1).replace('.', ',')}%`;
}

export function getPerfectFillFeedback(
  signedErrorUnits: number,
  filledUnits: number,
  targetUnits: number,
): string {
  const absUnits = Math.abs(signedErrorUnits);
  if (absUnits === 0) {
    return 'Hoàn hảo tuyệt đối! Bạn đổ đúng thể tích yêu cầu.';
  }
  const direction = signedErrorUnits < 0 ? 'thiếu' : 'dư';
  const diffStr = formatPercentagePointDiff(absUnits);
  if (absUnits <= 10) {
    return `Rất chuẩn! Đổ ${formatVolumePercent(filledUnits)} / ${formatVolumePercent(targetUnits)} (${direction} ${diffStr}).`;
  }
  if (absUnits <= 40) {
    return `Khá tốt! Bạn đổ ${direction} ${diffStr} so với mục tiêu.`;
  }
  return `Bạn đổ ${direction} ${diffStr} so với ${formatVolumePercent(targetUnits)}. Hãy cảm nhận tốc độ dâng của bình nhé!`;
}

export function getShareablePerfectFillUrl(
  origin: string | null | undefined,
): string | null {
  return buildShareableGameUrl(origin, '/vi/perfect-fill/');
}

export function buildPerfectFillShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const deviationLine = result.isPerfect
    ? 'Đổ đúng thể tích mục tiêu!'
    : `Lệch thể tích: ${formatPercentagePointDiff(result.rawError)} điểm phần trăm`;
  return buildSharedResultText({
    gameTitle: 'Đổ đầy chính xác',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
