export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface Rational {
  readonly num: bigint;
  readonly den: bigint; // always > 0n
}

export interface RationalPoint {
  readonly x: Rational;
  readonly y: Rational;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function makeRational(num: bigint, den: bigint = 1n): Rational {
  if (den === 0n) {
    throw new RangeError('Rational denominator cannot be zero');
  }
  if (num === 0n) {
    return { num: 0n, den: 1n };
  }
  let n = num;
  let d = den;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcdBigInt(n, d);
  return { num: n / g, den: d / g };
}

export const RATIONAL_ZERO: Rational = Object.freeze({ num: 0n, den: 1n });

/**
 * Converts a finite JS number to an exact BigInt Rational.
 * Integers convert directly; finite decimals convert using exact base-10 scaling.
 */
export function numberToRational(value: number): Rational {
  if (!Number.isFinite(value)) {
    throw new RangeError('Value must be a finite number');
  }
  if (Number.isInteger(value) && Number.isSafeInteger(value)) {
    return makeRational(BigInt(value), 1n);
  }
  const str = value.toString();
  if (str.includes('e') || str.includes('E')) {
    // Convert scientific notation string exactly
    const [mantissa, expStr] = str.split(/[eE]/);
    const exp = Number.parseInt(expStr, 10);
    const neg = mantissa.startsWith('-');
    const clean = neg ? mantissa.slice(1) : mantissa;
    const dotIdx = clean.indexOf('.');
    const digits = dotIdx >= 0 ? clean.slice(0, dotIdx) + clean.slice(dotIdx + 1) : clean;
    const fracLen = dotIdx >= 0 ? clean.length - dotIdx - 1 : 0;
    const totalExp = exp - fracLen;
    const baseNum = BigInt(digits) * (neg ? -1n : 1n);
    if (totalExp >= 0) {
      return makeRational(baseNum * 10n ** BigInt(totalExp), 1n);
    }
    return makeRational(baseNum, 10n ** BigInt(-totalExp));
  }
  const neg = str.startsWith('-');
  const clean = neg ? str.slice(1) : str;
  const dotIdx = clean.indexOf('.');
  if (dotIdx < 0) {
    return makeRational(BigInt(clean) * (neg ? -1n : 1n), 1n);
  }
  const intPart = clean.slice(0, dotIdx);
  const fracPart = clean.slice(dotIdx + 1);
  const num = BigInt(intPart + fracPart) * (neg ? -1n : 1n);
  const den = 10n ** BigInt(fracPart.length);
  return makeRational(num, den);
}

export function addRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function subRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mulRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.num, a.den * b.den);
}

export function divRational(a: Rational, b: Rational): Rational {
  if (b.num === 0n) {
    throw new RangeError('Division by zero rational');
  }
  return makeRational(a.num * b.den, a.den * b.num);
}

export function absRational(a: Rational): Rational {
  return a.num < 0n ? { num: -a.num, den: a.den } : a;
}

export function cmpRational(a: Rational, b: Rational): -1 | 0 | 1 {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs < rhs) return -1;
  if (lhs > rhs) return 1;
  return 0;
}

/**
 * Safely converts a Rational to a JavaScript number without overflowing
 * on very large BigInt numerators/denominators.
 */
export function rationalToNumber(r: Rational): number {
  if (r.num === 0n) {
    return 0;
  }
  const absNum = r.num < 0n ? -r.num : r.num;
  const sign = r.num < 0n ? -1 : 1;
  const direct = Number(absNum) / Number(r.den);
  if (Number.isFinite(direct)) {
    return sign * direct;
  }
  // Scale down via integer division preserving ~15 digits of precision
  const numStr = absNum.toString();
  const denStr = r.den.toString();
  const expDiff = numStr.length - denStr.length;
  const numPrefix = Number(numStr.slice(0, 15));
  const denPrefix = Number(denStr.slice(0, 15));
  const mantissa = (numPrefix / denPrefix) * 10 ** (expDiff - (Math.min(15, numStr.length) - Math.min(15, denStr.length)));
  return sign * mantissa;
}

export function toRationalPoint(p: Point2D): RationalPoint {
  return {
    x: numberToRational(p.x),
    y: numberToRational(p.y),
  };
}

export function rationalPointToNumber(p: RationalPoint): Point2D {
  return {
    x: rationalToNumber(p.x),
    y: rationalToNumber(p.y),
  };
}

/**
 * Evaluates signed side of point `q` relative to directed line `p1 -> p2`:
 * cross = (p2.x - p1.x) * (q.y - p1.y) - (p2.y - p1.y) * (q.x - p1.x)
 */
export function signedSideRational(
  p1: RationalPoint,
  p2: RationalPoint,
  q: RationalPoint,
): Rational {
  const dx1 = subRational(p2.x, p1.x);
  const dy1 = subRational(p2.y, p1.y);
  const dx2 = subRational(q.x, p1.x);
  const dy2 = subRational(q.y, p1.y);
  return subRational(mulRational(dx1, dy2), mulRational(dy1, dx2));
}

function intersectSegmentWithLine(
  a: RationalPoint,
  b: RationalPoint,
  sideA: Rational,
  sideB: Rational,
): RationalPoint {
  const denom = subRational(sideA, sideB);
  const t = divRational(sideA, denom);
  return {
    x: addRational(a.x, mulRational(t, subRational(b.x, a.x))),
    y: addRational(a.y, mulRational(t, subRational(b.y, a.y))),
  };
}

function rationalPointsEqual(a: RationalPoint, b: RationalPoint): boolean {
  return cmpRational(a.x, b.x) === 0 && cmpRational(a.y, b.y) === 0;
}

/**
 * Clips a convex polygon against one closed half-plane (`keepPositive ? side >= 0 : side <= 0`)
 * using exact BigInt rational Sutherland-Hodgman clipping.
 */
export function clipConvexPolygonHalfPlane(
  polygon: readonly RationalPoint[],
  p1: RationalPoint,
  p2: RationalPoint,
  keepPositive: boolean,
): RationalPoint[] {
  if (polygon.length < 3) {
    return [];
  }

  const out: RationalPoint[] = [];
  const n = polygon.length;

  const isInside = (side: Rational): boolean =>
    keepPositive ? side.num >= 0n : side.num <= 0n;

  for (let i = 0; i < n; i += 1) {
    const curr = polygon[i];
    const next = polygon[(i + 1) % n];
    const sideCurr = signedSideRational(p1, p2, curr);
    const sideNext = signedSideRational(p1, p2, next);
    const inCurr = isInside(sideCurr);
    const inNext = isInside(sideNext);

    if (inCurr && inNext) {
      out.push(next);
    } else if (inCurr && !inNext) {
      if (sideCurr.num !== 0n) {
        out.push(intersectSegmentWithLine(curr, next, sideCurr, sideNext));
      }
    } else if (!inCurr && inNext) {
      if (sideNext.num !== 0n) {
        out.push(intersectSegmentWithLine(curr, next, sideCurr, sideNext));
      }
      out.push(next);
    }
  }

  // Deduplicate consecutive identical points
  const deduped: RationalPoint[] = [];
  for (const pt of out) {
    if (
      deduped.length === 0 ||
      !rationalPointsEqual(deduped[deduped.length - 1], pt)
    ) {
      deduped.push(pt);
    }
  }
  if (
    deduped.length > 1 &&
    rationalPointsEqual(deduped[0], deduped[deduped.length - 1])
  ) {
    deduped.pop();
  }
  return deduped;
}

/**
 * Computes exact non-negative area of a polygon using the Shoelace formula
 * with BigInt rational arithmetic.
 */
export function computeRationalPolygonArea(
  polygon: readonly RationalPoint[],
): Rational {
  if (polygon.length < 3) {
    return RATIONAL_ZERO;
  }
  let sum2 = RATIONAL_ZERO;
  const n = polygon.length;
  for (let i = 0; i < n; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % n];
    const term = subRational(mulRational(a.x, b.y), mulRational(b.x, a.y));
    sum2 = addRational(sum2, term);
  }
  const absSum2 = absRational(sum2);
  return divRational(absSum2, makeRational(2n, 1n));
}

/**
 * Verifies that a polygon with >= 3 vertices is strictly convex and has positive area.
 */
export function isStrictlyConvexPolygon(vertices: readonly Point2D[]): boolean {
  if (vertices.length < 3) {
    return false;
  }
  const rVerts = vertices.map(toRationalPoint);
  const n = rVerts.length;
  let sign = 0;
  for (let i = 0; i < n; i += 1) {
    const a = rVerts[i];
    const b = rVerts[(i + 1) % n];
    const c = rVerts[(i + 2) % n];
    const cross = signedSideRational(a, b, c);
    if (cross.num === 0n) {
      return false;
    }
    const currSign = cross.num > 0n ? 1 : -1;
    if (sign === 0) {
      sign = currSign;
    } else if (sign !== currSign) {
      return false;
    }
  }
  return computeRationalPolygonArea(rVerts).num > 0n;
}
