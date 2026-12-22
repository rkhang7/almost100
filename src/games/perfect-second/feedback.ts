/**
 * Computes a truthful, encouraging Vietnamese feedback message for Perfect Second
 * solely from the measured `rawError` (ms) and signed `deltaMs` (ms).
 */
export function getPerfectSecondFeedback(rawError: number, deltaMs: number): string {
  if (typeof rawError !== 'number' || !Number.isFinite(rawError) || rawError < 0) {
    throw new RangeError('rawError must be a finite number >= 0');
  }
  if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs)) {
    throw new RangeError('deltaMs must be a finite number');
  }

  if (rawError === 0) {
    return 'Hoàn hảo tuyệt đối!';
  }
  if (rawError < 1) {
    return 'Chỉ thiếu chưa đầy 1 mili giây!';
  }
  if (rawError < 10) {
    return 'Gần đến mức khó tin!';
  }
  if (rawError < 50) {
    return 'Suýt nữa thì hoàn hảo!';
  }
  if (rawError < 100) {
    return 'Bạn gần chạm 100% rồi đấy!';
  }
  if (rawError < 300) {
    return 'Cảm nhận thời gian khá tốt!';
  }
  if (rawError < 1000) {
    return 'Thử điều chỉnh một chút nữa!';
  }
  return 'Thử lại xem lần này thế nào!';
}
