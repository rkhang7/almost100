import type { GameResult } from '../../core/results/index.ts';
import { formatScoreResult } from '../../core/scoring/index.ts';
import { buildShareableGameUrl, buildSharedResultText } from '../../lib/shareResult.ts';

export function getSameSizeFeedback(signedDiff: number): string {
  const abs = Math.abs(signedDiff);
  if (abs === 0) {
    return 'Trí nhớ kích thước hoàn hảo tuyệt đối!';
  }
  const dir = signedDiff > 0 ? 'lớn hơn' : 'nhỏ hơn';
  if (abs <= 3) {
    return `Siêu chuẩn! Hình của bạn chỉ ${dir} mẫu ${abs} đơn vị.`;
  }
  if (abs <= 15) {
    return `Rất gần! Hình của bạn ${dir} mẫu ${abs} đơn vị.`;
  }
  if (abs <= 40) {
    return `Khá tốt! Hình của bạn ${dir} mẫu ${abs} đơn vị.`;
  }
  return `Hình của bạn ${dir} mẫu ${abs} đơn vị. Thử ghi nhớ khoảng trống xung quanh vòng nhé!`;
}

export function getSameSizeComparisonDescription(
  targetRadius: number,
  selectedRadius: number,
): string {
  const diff = selectedRadius - targetRadius;
  if (diff === 0) {
    return `Trùng khớp tuyệt đối: cả hai hình tròn đều có bán kính ${targetRadius} đơn vị.`;
  }
  const dir = diff > 0 ? 'lớn hơn' : 'nhỏ hơn';
  return `Hình bạn chọn (${selectedRadius}) ${dir} hình mẫu (${targetRadius}) ${Math.abs(diff)} đơn vị.`;
}

export function getShareableSameSizeUrl(
  origin: string | null | undefined,
): string | null {
  return buildShareableGameUrl(origin, '/vi/same-size/');
}

export function buildSameSizeShareText(
  result: GameResult,
  shareUrl: string | null,
): string {
  const formattedScore = formatScoreResult(result);
  const deviationLine = result.isPerfect
    ? 'Kích thước trùng khớp tuyệt đối!'
    : `Lệch bán kính: ${Math.round(result.rawError)} đơn vị`;
  return buildSharedResultText({
    gameTitle: 'Ghi nhớ kích thước',
    formattedScore,
    deviationLine,
    shareUrl,
  });
}
