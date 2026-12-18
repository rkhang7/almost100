(function (root) {
  'use strict';

  const scoreFmt = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const msFmt = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const secFmt = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  const intFmt = new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 0,
  });

  function formatScore(scoreValue, rawError, options) {
    const opts = options || {};
    const includePercent = opts.includePercent !== false;

    if (
      typeof scoreValue !== 'number' ||
      !Number.isFinite(scoreValue) ||
      scoreValue < 0 ||
      scoreValue > 100
    ) {
      return '—';
    }
    if (
      rawError !== undefined &&
      (typeof rawError !== 'number' || !Number.isFinite(rawError) || rawError < 0)
    ) {
      return '—';
    }

    let n = scoreValue === 0 ? 0 : scoreValue;
    if (rawError !== undefined) {
      n = rawError === 0 ? 100 : Math.min(99.99, n);
    } else if (n < 100 && n >= 99.995) {
      n = 99.99;
    }

    if (n === 0) n = 0;
    return scoreFmt.format(n) + (includePercent ? '%' : '');
  }

  function formatPercentError(percentValue) {
    if (typeof percentValue !== 'number' || !Number.isFinite(percentValue) || percentValue < 0) {
      return '—';
    }
    if (percentValue === 0) {
      return '0,00%';
    }
    if (percentValue < 0.01) {
      return '< 0,01%';
    }
    return scoreFmt.format(percentValue) + '%';
  }

  function formatMilliseconds(msValue) {
    if (typeof msValue !== 'number' || !Number.isFinite(msValue) || msValue < 0) {
      return '—';
    }
    if (msValue === 0) {
      return '0 ms';
    }
    if (msValue < 0.01) {
      return '< 0,01 ms';
    }
    return msFmt.format(msValue) + ' ms';
  }

  function formatSeconds(secondsValue, rawErrorMs) {
    if (typeof secondsValue !== 'number' || !Number.isFinite(secondsValue) || secondsValue < 0) {
      return '—';
    }
    if (rawErrorMs !== undefined && (typeof rawErrorMs !== 'number' || !Number.isFinite(rawErrorMs))) {
      return '—';
    }
    const s = secondsValue === 0 ? 0 : secondsValue;
    const formatted = secFmt.format(s);
    if (rawErrorMs !== undefined && rawErrorMs !== 0 && formatted === '10,000') {
      return '≈ ' + formatted + ' s';
    }
    return formatted + ' s';
  }

  function formatTimeDeviation(deltaMs) {
    if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs)) {
      return '—';
    }
    if (deltaMs === 0) {
      return 'Chính xác 10 giây.';
    }
    return (deltaMs < 0 ? 'Sớm ' : 'Muộn ') + formatMilliseconds(Math.abs(deltaMs));
  }

  function formatSignedUnit(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return '—';
    }
    const v = value === 0 ? 0 : value;
    return intFmt.format(v);
  }

  const api = Object.freeze({
    formatScore,
    formatPercentError,
    formatMilliseconds,
    formatSeconds,
    formatTimeDeviation,
    formatSignedUnit,
  });

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ScoreFormat = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
