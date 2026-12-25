import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';

export function getPerfectLineFeedback(rawError: number, scale: number): string {
  if (rawError === 0) {
    return 'Đường thẳng hoàn hảo tuyệt đối!';
  }
  const ratio = scale > 0 ? rawError / scale : 1;
  if (ratio <= 0.01) {
    return 'Rất thẳng! Nét vẽ gần như tuyệt đối.';
  }
  if (ratio <= 0.03) {
    return 'Khá thẳng! Giữ cổ tay đều hơn ở giữa nét.';
  }
  if (ratio <= 0.08) {
    return 'Nét còn hơi cong. Nhìn hướng thẳng tới điểm B nhé.';
  }
  return 'Nét lệch khá nhiều khỏi đường thẳng AB. Thử kéo dứt khoát hơn!';
}

export function getShareablePerfectLineUrl(
  origin: string | null | undefined,
): string | null {
  return buildShareableGameUrl(origin, '/vi/perfect-line/');
}

export function buildPerfectLineShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const deviationLine = result.isPerfect
    ? 'Nét vẽ thẳng tuyệt đối!'
    : `Sai số đường thẳng: ${result.rawError.toFixed(1).replace('.', ',')} đơn vị`;
  return buildSharedResultText({
    gameTitle: 'Vẽ đường thẳng',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
