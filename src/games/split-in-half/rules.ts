import {
  absRational,
  addRational,
  clipConvexPolygonHalfPlane,
  cmpRational,
  computeRationalPolygonArea,
  isStrictlyConvexPolygon,
  rationalPointToNumber,
  rationalToNumber,
  subRational,
  toRationalPoint,
  type Point2D,
  type Rational,
} from './geometry.ts';

export type SplitCutRejectReason =
  | 'INVALID_POLYGON'
  | 'INVALID_POINTS'
  | 'IDENTICAL_POINTS'
  | 'CUT_MISSES_POLYGON'
  | 'TANGENT_CUT';

export interface SplitInHalfEvaluationValid {
  readonly valid: true;
  readonly areaA: Rational;
  readonly areaB: Rational;
  readonly totalArea: Rational;
  readonly areaDiff: Rational;
  readonly isExactEqual: boolean;
  readonly rawError: number;
  readonly scale: number;
  readonly percentA: number;
  readonly percentB: number;
  readonly diffPercent: number;
  readonly polygonA: readonly Point2D[];
  readonly polygonB: readonly Point2D[];
  readonly lineStart: Point2D;
  readonly lineEnd: Point2D;
}

export interface SplitInHalfEvaluationInvalid {
  readonly valid: false;
  readonly reason: SplitCutRejectReason;
}

export type SplitInHalfEvaluation =
  | SplitInHalfEvaluationValid
  | SplitInHalfEvaluationInvalid;

export function getSplitCutRejectMessage(reason: SplitCutRejectReason): string {
  switch (reason) {
    case 'INVALID_POLYGON':
      return 'Đa giác không hợp lệ.';
    case 'INVALID_POINTS':
      return 'Tọa độ đường cắt không hợp lệ.';
    case 'IDENTICAL_POINTS':
      return 'Hãy kéo để chọn hai điểm cắt khác nhau.';
    case 'CUT_MISSES_POLYGON':
      return 'Đường cắt phải đi qua bên trong đa giác.';
    case 'TANGENT_CUT':
      return 'Đường cắt chạm biên và chưa chia đa giác thành hai phần có diện tích dương.';
  }
}

/**
 * Evaluates a cutting line through distinct points `p1, p2` against a convex polygon
 * using exact BigInt rational half-plane clipping and exact Shoelace area arithmetic.
 */
export function evaluateSplitInHalfCut(
  polygon: readonly Point2D[],
  p1: Point2D,
  p2: Point2D,
): SplitInHalfEvaluation {
  if (!isStrictlyConvexPolygon(polygon)) {
    return { valid: false, reason: 'INVALID_POLYGON' };
  }
  if (
    !Number.isFinite(p1.x) ||
    !Number.isFinite(p1.y) ||
    !Number.isFinite(p2.x) ||
    !Number.isFinite(p2.y)
  ) {
    return { valid: false, reason: 'INVALID_POINTS' };
  }
  const rp1 = toRationalPoint(p1);
  const rp2 = toRationalPoint(p2);
  if (cmpRational(rp1.x, rp2.x) === 0 && cmpRational(rp1.y, rp2.y) === 0) {
    return { valid: false, reason: 'IDENTICAL_POINTS' };
  }

  const rPoly = polygon.map(toRationalPoint);
  const rTotal = computeRationalPolygonArea(rPoly);

  const leftPoly = clipConvexPolygonHalfPlane(rPoly, rp1, rp2, true);
  const rightPoly = clipConvexPolygonHalfPlane(rPoly, rp1, rp2, false);

  const areaA = computeRationalPolygonArea(leftPoly);
  const areaB = computeRationalPolygonArea(rightPoly);

  if (areaA.num === 0n && areaB.num === 0n) {
    return { valid: false, reason: 'CUT_MISSES_POLYGON' };
  }
  if (areaA.num === 0n || areaB.num === 0n) {
    return { valid: false, reason: 'TANGENT_CUT' };
  }

  const totalArea = addRational(areaA, areaB);
  const areaDiff = absRational(subRational(areaA, areaB));
  const isExactEqual = areaDiff.num === 0n;

  const scale = rationalToNumber(rTotal);
  let rawError = isExactEqual ? 0 : rationalToNumber(areaDiff);
  // Guarantee a strictly positive mathematical error never underflows to 0
  if (!isExactEqual && rawError <= 0) {
    rawError = Number.MIN_VALUE;
  }

  const areaANum = rationalToNumber(areaA);
  const areaBNum = rationalToNumber(areaB);
  const totalNum = rationalToNumber(totalArea);
  const percentA = totalNum > 0 ? (areaANum / totalNum) * 100 : 0;
  const percentB = totalNum > 0 ? (areaBNum / totalNum) * 100 : 0;
  const diffPercent = totalNum > 0 ? (rawError / totalNum) * 100 : 0;

  return {
    valid: true,
    areaA,
    areaB,
    totalArea,
    areaDiff,
    isExactEqual,
    rawError,
    scale,
    percentA,
    percentB,
    diffPercent,
    polygonA: leftPoly.map(rationalPointToNumber),
    polygonB: rightPoly.map(rationalPointToNumber),
    lineStart: { x: p1.x, y: p1.y },
    lineEnd: { x: p2.x, y: p2.y },
  };
}
