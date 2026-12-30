'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  GameShell,
  RecentAttemptsList,
} from '../../../../components/game/index.ts';
import {
  areResultsCanonicallyEqual,
  comparePreviousAttempt,
} from '../../../../core/results/index.ts';
import {
  COLOR_MATCH_CHANNEL_MAX,
  COLOR_MATCH_CHANNEL_MIN,
  COLOR_MATCH_DEFINITION,
  buildColorMatchShareText,
  createColorMatchController,
  formatChannelCorrection,
  formatChannelLabel,
  formatRgbDistance,
  getColorMatchFeedback,
  getReadableTextColor,
  getShareableColorMatchUrl,
  rgbToCss,
  type ColorMatchController,
} from '../../../../games/color-match/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import { useLocale } from '../../../../i18n/LocaleContext.tsx';
import { formatGenericAttemptComparison } from '../../../../lib/attemptComparison.ts';
import styles from './ColorMatchGame.module.css';

const CHANNELS = [
  { key: 'r' as const, label: 'Đỏ (R)', inputClass: styles.sliderInputRed },
  { key: 'g' as const, label: 'Xanh lá (G)', inputClass: styles.sliderInputGreen },
  { key: 'b' as const, label: 'Xanh dương (B)', inputClass: styles.sliderInputBlue },
];

export function ColorMatchGame() {
  const locale = useLocale();
  const isEn = locale === 'en';
  const controllerRef = useRef<ColorMatchController | null>(null);
  const [, setUiRevision] = useState(0);

  const controllerFactory = useCallback(() => {
    const ctrl = createColorMatchController();
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel } = useGameEngine({
    definition: COLOR_MATCH_DEFINITION,
    controllerFactory,
  });

  const activeController =
    (controller as ColorMatchController | null) ?? controllerRef.current;

  useEffect(() => {
    if (!activeController) return;
    return activeController.subscribeUI(() => {
      setUiRevision((rev) => rev + 1);
    });
  }, [activeController]);

  const { session, previousAttempt, previousBest, lastSaveOutcome } = snapshot;
  const state = session.state;
  const uiState = activeController?.getUIState(snapshot) ?? {
    challenge: null,
    selected: { r: 128, g: 128, b: 128 },
    lastEvaluation: null,
    validationError: null,
  };

  const handleSliderChange = useCallback(
    (channel: 'r' | 'g' | 'b') => (event: ChangeEvent<HTMLInputElement>) => {
      if (!engine || !activeController) return;
      const numeric = Number(event.target.value);
      activeController.setChannel(engine.getRoundContext(), channel, numeric);
    },
    [engine, activeController],
  );

  const handleConfirm = useCallback(() => {
    if (!engine || !activeController) return;
    activeController.submit(engine.getRoundContext());
  }, [engine, activeController]);

  const shareTextBuilder = useCallback(
    (result: NonNullable<typeof session.result>) => {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : null;
      return buildColorMatchShareText(
        result,
        getShareableColorMatchUrl(origin, locale),
        locale,
      );
    },
    [locale],
  );

  const recordImprovementDetail = useMemo(() => {
    if (
      state !== 'COMPLETED' ||
      session.result === null ||
      lastSaveOutcome?.decision.reason !== 'improved' ||
      previousBest === null
    ) {
      return null;
    }
    const improved = previousBest.rawError - session.result.rawError;
    if (!Number.isFinite(improved) || improved <= 0) return null;
    return improved < 0.01
      ? isEn
        ? 'More accurate than previous best by less than 0.01 RGB units.'
        : 'Chính xác hơn kỷ lục cũ dưới 0,01 đơn vị RGB.'
      : isEn
        ? `More accurate than previous best by ${formatRgbDistance(improved)} RGB units.`
        : `Chính xác hơn kỷ lục cũ ${formatRgbDistance(improved)} đơn vị RGB.`;
  }, [state, session.result, lastSaveOutcome, previousBest, isEn]);

  const previousAttemptComparison = useMemo(() => {
    if (state !== 'COMPLETED' || !session.result || !previousAttempt) return null;
    if (
      recordImprovementDetail !== null &&
      previousBest !== null &&
      areResultsCanonicallyEqual(previousAttempt, previousBest)
    ) {
      return null;
    }
    return formatGenericAttemptComparison(
      comparePreviousAttempt(session.result, previousAttempt),
      {
        formatRawDelta: (abs) =>
          isEn
            ? `${formatRgbDistance(abs)} RGB units`
            : `${formatRgbDistance(abs)} đơn vị RGB`,
      },
    );
  }, [state, session.result, previousAttempt, previousBest, recordImprovementDetail, isEn]);

  const recentAttempts = useMemo(() => {
    if (!engine) return [];
    return engine.getHistory().slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, snapshot]);

  const evaluation = uiState.lastEvaluation;
  const targetCss = uiState.challenge
    ? rgbToCss(uiState.challenge.target)
    : 'rgb(128, 128, 128)';
  const selectedCss = rgbToCss(uiState.selected);

  return (
    <GameShell
      definition={COLOR_MATCH_DEFINITION}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      activeStatusLabel={
        state === 'PLAYING' ? (isEn ? 'Mixing RGB' : 'Pha RGB') : undefined
      }
      onActiveAction={handleConfirm}
      onRetry={() => {
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      resultCopyTextBuilder={shareTextBuilder}
      resultCardDataBuilder={(result, formattedScore, feedbackText) => ({
        gameId: COLOR_MATCH_DEFINITION.id,
        gameTitle: isEn ? 'Color Match' : COLOR_MATCH_DEFINITION.title,
        formattedScore,
        feedbackText: evaluation
          ? getColorMatchFeedback(evaluation.rawError, evaluation.isPerfect, locale)
          : feedbackText,
        measuredSummary: evaluation
          ? evaluation.isPerfect
            ? isEn
              ? `${evaluation.targetHex} — Exact 100% match!`
              : `${evaluation.targetHex} — Trùng khớp 100%!`
            : isEn
              ? `${evaluation.selectedHex} vs ${evaluation.targetHex}`
              : `${evaluation.selectedHex} so với ${evaluation.targetHex}`
          : result.summaryText,
        accentColor: COLOR_MATCH_DEFINITION.accentColor,
        targetHex: evaluation?.targetHex ?? null,
        selectedHex: evaluation?.selectedHex ?? null,
      })}
      showRawErrorDescription={false}
      resultRecordDetail={recordImprovementDetail}
      resultPreviousAttemptComparison={previousAttemptComparison}
      isPerfectCelebration={
        state === 'COMPLETED' && session.result?.isPerfect === true
      }
      resultRecentContent={
        state === 'COMPLETED' && recentAttempts.length > 0 ? (
          <RecentAttemptsList
            attempts={recentAttempts}
            formatDetail={(attempt) =>
              attempt.isPerfect
                ? isEn
                  ? 'Exact match'
                  : 'Trùng khớp tuyệt đối'
                : isEn
                  ? `Off by ${formatRgbDistance(attempt.rawError)} RGB units`
                  : `Lệch ${formatRgbDistance(attempt.rawError)} đv RGB`
            }
          />
        ) : null
      }
      resultSummaryContent={
        state === 'COMPLETED' && evaluation ? (
          <div className={styles.resultSummary} data-testid="color-match-summary">
            <div className={styles.resultSwatches}>
              <div
                className={styles.resultSwatchChip}
                style={{
                  backgroundColor: rgbToCss(evaluation.target),
                  color: getReadableTextColor(evaluation.target),
                }}
                data-testid="color-match-target-reveal"
              >
                <span>{isEn ? 'Target' : 'Mẫu'}</span>
                <span>{evaluation.targetHex}</span>
                <span>
                  rgb({evaluation.target.r}, {evaluation.target.g},{' '}
                  {evaluation.target.b})
                </span>
              </div>
              <div
                className={styles.resultSwatchChip}
                style={{
                  backgroundColor: rgbToCss(evaluation.selected),
                  color: getReadableTextColor(evaluation.selected),
                }}
                data-testid="color-match-selected-reveal"
              >
                <span>{isEn ? 'Your mix' : 'Bạn chọn'}</span>
                <span>{evaluation.selectedHex}</span>
                <span>
                  rgb({evaluation.selected.r}, {evaluation.selected.g},{' '}
                  {evaluation.selected.b})
                </span>
              </div>
            </div>

            {!evaluation.isPerfect ? (
              <ul className={styles.channelList} data-testid="color-match-channel-diffs">
                {evaluation.channelDiffs.map((diff) => (
                  <li key={diff.channel} className={styles.channelItem}>
                    <strong>{formatChannelLabel(diff.channel, locale).toUpperCase()}:</strong>{' '}
                    {formatChannelCorrection(diff, locale)}
                  </li>
                ))}
              </ul>
            ) : null}

            <p className={styles.disclaimer}>
              {isEn
                ? 'This is an RGB color-matching challenge, not a medical vision test.'
                : 'Đây là thử thách khớp mã màu RGB, không phải bài kiểm tra thị giác y khoa.'}
            </p>
          </div>
        ) : null
      }
      stageSlot={
        <div className={styles.boardStage}>
          <div className={styles.swatchPair}>
            <div className={styles.swatchCard}>
              <span className={styles.swatchLabel}>
                {isEn ? 'Target color' : 'Màu mẫu'}
              </span>
              <div
                className={styles.swatchBox}
                style={{ backgroundColor: targetCss }}
                role="img"
                aria-label={
                  isEn
                    ? 'Target sRGB color swatch to match'
                    : 'Ô màu mẫu sRGB cần pha theo'
                }
                data-testid="color-match-target-swatch"
              />
            </div>
            <div className={styles.swatchCard}>
              <span className={styles.swatchLabel}>
                {isEn ? 'Your color' : 'Màu của bạn'}
              </span>
              <div
                className={styles.swatchBox}
                style={{ backgroundColor: selectedCss }}
                role="img"
                aria-label={
                  isEn
                    ? `Your mixed color: red ${uiState.selected.r}, green ${uiState.selected.g}, blue ${uiState.selected.b}`
                    : `Ô màu bạn đang pha: đỏ ${uiState.selected.r}, xanh lá ${uiState.selected.g}, xanh dương ${uiState.selected.b}`
                }
                data-testid="color-match-player-swatch"
              />
            </div>
          </div>

          {state === 'PLAYING' ? (
            <div className={styles.slidersCard}>
              {CHANNELS.map(({ key, label, inputClass }) => {
                const displayLabel = isEn
                  ? key === 'r'
                    ? 'Red (R)'
                    : key === 'g'
                      ? 'Green (G)'
                      : 'Blue (B)'
                  : label;
                return (
                <div key={key} className={styles.sliderRow}>
                  <label
                    htmlFor={`color-match-slider-${key}`}
                    className={styles.sliderLabel}
                  >
                    {displayLabel}
                  </label>
                  <input
                    id={`color-match-slider-${key}`}
                    type="range"
                    min={COLOR_MATCH_CHANNEL_MIN}
                    max={COLOR_MATCH_CHANNEL_MAX}
                    step={1}
                    value={uiState.selected[key]}
                    onChange={handleSliderChange(key)}
                    className={`${styles.sliderInput} ${inputClass}`}
                    data-testid={`color-match-slider-${key}`}
                    aria-label={
                      isEn
                        ? `Adjust ${displayLabel} channel`
                        : `Điều chỉnh kênh ${label}`
                    }
                  />
                  <span
                    className={styles.sliderValue}
                    data-testid={`color-match-value-${key}`}
                  >
                    {uiState.selected[key]}
                  </span>
                </div>
                );
              })}
              {uiState.validationError ? (
                <p className={styles.validationError} role="alert">
                  {uiState.validationError}
                </p>
              ) : null}
              <p className={styles.disclaimer}>
                {isEn
                  ? 'Fun sRGB color-matching challenge — not a medical vision test.'
                  : 'Thử thách khớp mã màu sRGB giải trí — không phải bài kiểm tra thị giác y khoa.'}
              </p>
            </div>
          ) : null}
        </div>
      }
    />
  );
}
