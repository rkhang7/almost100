import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';
import { formatTenthsDeg } from './rules.ts';

export function getPerfectAngleFeedback(
  rawErrorTenths: number,
  isTooSmall: boolean,
): string {
  if (rawErrorTenths === 0) {
    return 'Góc chính xác tuyệt đối!';
  }
  const dir = isTooSmall ? 'nhỏ hơn' : 'lớn hơn';
  if (rawErrorTenths <= 10) {
    return `Rất sát! Chỉ ${dir} mục tiêu ${formatTenthsDeg(rawErrorTenths)}.`;
  }
  if (rawErrorTenths <= 50) {
    return `Khá chuẩn! Góc đang ${dir} mục tiêu ${formatTenthsDeg(rawErrorTenths)}.`;
  }
  return `Góc đang ${dir} mục tiêu ${formatTenthsDeg(rawErrorTenths)}. Thử ước lượng lại nhé!`;
}

export function getShareablePerfectAngleUrl(
  origin: string | null | undefined,
): string | null {
  return buildShareableGameUrl(origin, '/vi/perfect-angle/');
}

export function buildPerfectAngleShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const deviationLine = result.isPerfect
    ? 'Ước lượng góc chính xác 0,0°!'
    : `Lệch góc: ${formatTenthsDeg(result.rawError)}`;
  return buildSharedResultText({
    gameTitle: 'Ước lượng góc',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
