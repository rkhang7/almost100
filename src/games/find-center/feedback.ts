/**
 * Computes a truthful, encouraging Vietnamese feedback message for Find the Center
 * using raw grid-unit error for tight accuracy and normalized error (rawError / radius)
 * for larger deviations across varying circle radii.
 */
export function getFindCenterFeedback(
  rawError: number,
  radius: number,
  dx?: number,
  dy?: number,
): string {
  if (
    typeof rawError !== 'number' ||
    !Number.isFinite(rawError) ||
    rawError < 0
  ) {
    throw new RangeError('rawError must be a finite number >= 0');
  }
  if (typeof radius !== 'number' || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('radius must be a finite number > 0');
  }

  if (rawError === 0) {
    return 'Bạn đã tìm đúng tâm tuyệt đối!';
  }
  if (rawError === 1) {
    if (typeof dx === 'number' && typeof dy === 'number') {
      if (dx === 1 && dy === 0) return 'Chỉ lệch 1 đơn vị sang phải!';
      if (dx === -1 && dy === 0) return 'Chỉ lệch 1 đơn vị sang trái!';
      if (dx === 0 && dy === -1) return 'Chỉ lệch 1 đơn vị lên trên!';
      if (dx === 0 && dy === 1) return 'Chỉ lệch 1 đơn vị xuống dưới!';
    }
    return 'Chỉ lệch đúng 1 đơn vị!';
  }
  if (rawError <= 3) {
    return 'Suýt nữa thì hoàn hảo!';
  }
  if (rawError <= 10) {
    return 'Mắt bạn khá chuẩn đấy!';
  }

  const normalizedError = rawError / radius;
  if (normalizedError <= 0.1) {
    return 'Gần trúng tâm rồi!';
  }
  if (normalizedError <= 0.25) {
    return 'Thử căn lại một chút nhé!';
  }
  return 'Lần này hơi xa tâm rồi!';
}

/**
 * Builds a concise Vietnamese correction hint pointing from the player's
 * selected coordinate TOWARD the actual circle center.
 *
 * Sign convention:
 *   dx = selectedX - centerX  =>  dx > 0 means true center is to the LEFT.
 *   dy = selectedY - centerY  =>  dy > 0 means true center is ABOVE.
 *
 * Returns `null` when dx === 0 && dy === 0 (exact center).
 */
export function getFindCenterCorrectionHint(
  dx: number,
  dy: number,
): string | null {
  if (
    typeof dx !== 'number' ||
    typeof dy !== 'number' ||
    !Number.isFinite(dx) ||
    !Number.isFinite(dy)
  ) {
    return null;
  }
  if (dx === 0 && dy === 0) {
    return null;
  }
  const vertical = dy > 0 ? 'phía trên' : dy < 0 ? 'phía dưới' : null;
  const horizontal = dx > 0 ? 'bên trái' : dx < 0 ? 'bên phải' : null;

  if (vertical && horizontal) {
    return `Tâm thật nằm ${vertical} ${horizontal} điểm bạn chọn.`;
  }
  if (horizontal) {
    return `Tâm thật nằm ${horizontal} điểm bạn chọn.`;
  }
  return `Tâm thật nằm ${vertical} điểm bạn chọn.`;
}
