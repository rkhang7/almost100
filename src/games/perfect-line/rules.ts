import type { LinePoint } from './challenge.ts';

export const PERFECT_LINE_TARGET_RADIUS = 20;
export const PERFECT_LINE_MIN_SAMPLES = 8;
export const PERFECT_LINE_MAX_BACKTRACK_RATIO = 0.05;
export const PERFECT_LINE_RESAMPLE_COUNT = 101;

export type PerfectLineRejectReason =
  | 'EMPTY_STROKE'
  | 'INVALID_COORDINATES'
  | 'TOO_FEW_SAMPLES'
  | 'DEGENERATE_STROKE'
  | 'WRONG_START'
  | 'WRONG_END'
  | 'EXCESSIVE_BACKTRACK';

export interface PerfectLineEvaluationValid {
  readonly valid: true;
  readonly rawError: number;
  readonly rmsDeviation: number;
  readonly endpointError: number;
  readonly scale: number;
  readonly isExactPerfect: boolean;
  readonly maxDeviation: number;
  readonly maxDeviationPoint: LinePoint;
  readonly maxDeviationFoot: LinePoint;
  readonly resampledPoints: readonly LinePoint[];
  readonly originalPoints: readonly LinePoint[];
}

export interface PerfectLineEvaluationInvalid {
  readonly valid: false;
  readonly reason: PerfectLineRejectReason;
}

export type PerfectLineEvaluation =
  | PerfectLineEvaluationValid
  | PerfectLineEvaluationInvalid;

export function getPerfectLineRejectMessage(reason: PerfectLineRejectReason): string {
  switch (reason) {
    case 'EMPTY_STROKE':
      return 'Hãy vẽ một nét liên tục từ A đến B.';
    case 'INVALID_COORDINATES':
      return 'Tọa độ nét vẽ không hợp lệ.';
    case 'TOO_FEW_SAMPLES':
      return 'Nét vẽ quá ngắn hoặc thiếu mẫu. Hãy vẽ chậm hơn một chút từ A đến B.';
    case 'DEGENERATE_STROKE':
      return 'Chiều dài nét vẽ không hợp lệ.';
    case 'WRONG_START':
      return 'Hãy bắt đầu nét vẽ bên trong vùng tròn A.';
    case 'WRONG_END':
      return 'Hãy kết thúc nét vẽ bên trong vùng tròn B.';
    case 'EXCESSIVE_BACKTRACK':
      return 'Nét vẽ quay ngược quá nhiều so với hướng từ A đến B.';
  }
}

export function deduplicateConsecutivePoints(points: readonly LinePoint[]): LinePoint[] {
  const out: LinePoint[] = [];
  for (const p of points) {
    if (
      out.length === 0 ||
      out[out.length - 1].x !== p.x ||
      out[out.length - 1].y !== p.y
    ) {
      out.push({ x: p.x, y: p.y });
    }
  }
  return out;
}

export function resamplePolyline(
  points: readonly LinePoint[],
  count: number,
): LinePoint[] {
  const cumLen: number[] = [0];
  for (let i = 1; i < points.length; i += 1) {
    const seg = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumLen.push(cumLen[i - 1] + seg);
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen <= 0 || count < 2) {
    return points.slice();
  }

  const resampled: LinePoint[] = [];
  let segIdx = 0;
  for (let k = 0; k < count; k += 1) {
    const targetDist = (k / (count - 1)) * totalLen;
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < targetDist) {
      segIdx += 1;
    }
    const segStart = cumLen[segIdx];
    const segEnd = cumLen[segIdx + 1];
    const segSpan = segEnd - segStart;
    const t = segSpan > 0 ? (targetDist - segStart) / segSpan : 0;
    const p0 = points[segIdx];
    const p1 = points[segIdx + 1];
    resampled.push({
      x: p0.x + t * (p1.x - p0.x),
      y: p0.y + t * (p1.y - p0.y),
    });
  }
  return resampled;
}

function hasExactZeroCrossProduct(p: LinePoint, a: LinePoint, b: LinePoint): boolean {
  if (
    Number.isSafeInteger(p.x) &&
    Number.isSafeInteger(p.y) &&
    Number.isSafeInteger(a.x) &&
    Number.isSafeInteger(a.y) &&
    Number.isSafeInteger(b.x) &&
    Number.isSafeInteger(b.y)
  ) {
    const lhs = BigInt(p.x - a.x) * BigInt(b.y - a.y);
    const rhs = BigInt(p.y - a.y) * BigInt(b.x - a.x);
    return lhs === rhs;
  }
  const cross = (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
  return cross === 0;
}

export function evaluatePerfectLineStroke(
  rawPoints: readonly LinePoint[],
  a: LinePoint,
  b: LinePoint,
): PerfectLineEvaluation {
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) {
    return { valid: false, reason: 'EMPTY_STROKE' };
  }
  for (const p of rawPoints) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      return { valid: false, reason: 'INVALID_COORDINATES' };
    }
  }

  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abLen = Math.hypot(abx, aby);
  if (!Number.isFinite(abLen) || abLen <= 0) {
    return { valid: false, reason: 'DEGENERATE_STROKE' };
  }

  const points = deduplicateConsecutivePoints(rawPoints);
  if (points.length < PERFECT_LINE_MIN_SAMPLES) {
    return { valid: false, reason: 'TOO_FEW_SAMPLES' };
  }

  const first = points[0];
  const last = points[points.length - 1];
  const startDist = Math.hypot(first.x - a.x, first.y - a.y);
  const endDist = Math.hypot(last.x - b.x, last.y - b.y);

  if (startDist > PERFECT_LINE_TARGET_RADIUS) {
    return { valid: false, reason: 'WRONG_START' };
  }
  if (endDist > PERFECT_LINE_TARGET_RADIUS) {
    return { valid: false, reason: 'WRONG_END' };
  }

  // Check total arc length and backward projection exceeding 5% of AB length
  const ux = abx / abLen;
  const uy = aby / abLen;
  let totalArc = 0;
  let maxProj = -Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (i > 0) {
      totalArc += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
    const proj = (p.x - a.x) * ux + (p.y - a.y) * uy;
    if (proj > maxProj) {
      maxProj = proj;
    } else if (maxProj - proj > abLen * PERFECT_LINE_MAX_BACKTRACK_RATIO) {
      return { valid: false, reason: 'EXCESSIVE_BACKTRACK' };
    }
  }

  if (totalArc <= 0) {
    return { valid: false, reason: 'DEGENERATE_STROKE' };
  }

  const resampled = resamplePolyline(points, PERFECT_LINE_RESAMPLE_COUNT);
  let sumSq = 0;
  let maxDev = 0;
  let maxDevPoint = resampled[0];
  let maxDevFoot = a;

  for (const p of resampled) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    const perp = Math.abs(px * uy - py * ux);
    sumSq += perp * perp;
    if (perp > maxDev) {
      maxDev = perp;
      maxDevPoint = p;
      const proj = px * ux + py * uy;
      maxDevFoot = { x: a.x + proj * ux, y: a.y + proj * uy };
    }
  }

  const rmsDeviation = Math.sqrt(sumSq / resampled.length);
  const endpointError = (startDist + endDist) / 2;

  const exactEndpoints =
    first.x === a.x && first.y === a.y && last.x === b.x && last.y === b.y;
  const allCollinear = points.every((p) => hasExactZeroCrossProduct(p, a, b));
  const isExactPerfect = exactEndpoints && allCollinear;

  let rawError = isExactPerfect ? 0 : rmsDeviation + endpointError;
  if (!isExactPerfect && rawError <= 0) {
    // Hidden deviation between resampled points or floating-point rounding must never give 100%
    rawError = Number.MIN_VALUE;
  }

  return {
    valid: true,
    rawError,
    rmsDeviation,
    endpointError,
    scale: abLen,
    isExactPerfect,
    maxDeviation: maxDev,
    maxDeviationPoint: maxDevPoint,
    maxDeviationFoot: maxDevFoot,
    resampledPoints: resampled,
    originalPoints: points,
  };
}
