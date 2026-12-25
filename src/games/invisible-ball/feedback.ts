import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';

export function formatHiddenTimingMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0 ms';
  const abs = Math.abs(ms);
  if (abs === 0) return '0 ms';
  if (abs < 0.1) return '< 0,1 ms';
  return `${Math.round(abs)} ms`;
}

export function getInvisibleBallFeedback(
  signedErrorMs: number,
  targetHiddenMs: number,
): string {
  const absError = Math.abs(signedErrorMs);
  if (absError === 0) {
    return 'Hoàn hảo tuyệt đối! Bạn dừng đúng khoảnh khắc tâm bóng chạm vạch.';
  }
  const direction = signedErrorMs < 0 ? 'sớm' : 'muộn';
  const ratio = targetHiddenMs > 0 ? absError / targetHiddenMs : 1;
  if (ratio <= 0.03) {
    return `Rất sát! Bạn bấm ${direction} chỉ ${formatHiddenTimingMs(absError)}.`;
  }
  if (ratio <= 0.08) {
    return `Khá tốt! Bạn bấm ${direction} ${formatHiddenTimingMs(absError)}.`;
  }
  if (ratio <= 0.2) {
    return `Bạn bấm ${direction} ${formatHiddenTimingMs(absError)}. Nhẩm đều tốc độ bóng nhé.`;
  }
  return `Lệch khá xa (${direction} ${formatHiddenTimingMs(absError)}). Quan sát kỹ đoạn bóng còn nhìn thấy!`;
}

export function getShareableInvisibleBallUrl(
  origin: string | null | undefined,
): string | null {
  return buildShareableGameUrl(origin, '/vi/invisible-ball/');
}

export function buildInvisibleBallShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const deviationLine = result.isPerfect
    ? 'Dừng đúng tâm bóng tuyệt đối!'
    : `Độ lệch thời gian: ${formatHiddenTimingMs(result.rawError)}`;
  return buildSharedResultText({
    gameTitle: 'Quả bóng vô hình',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
