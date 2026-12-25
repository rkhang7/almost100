import type {
  GameController,
  GameEngineSnapshot,
  GameModuleContext,
} from '../../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../../core/results/index.ts';
import {
  generateColorMatchChallenge,
  type ColorMatchChallenge,
  type RgbColor,
} from './challenge.ts';
import { COLOR_MATCH_UNIT } from './definition.ts';
import { formatRgbDistance, getColorMatchFeedback } from './feedback.ts';
import {
  evaluateColorMatch,
  isValidRgbChannel,
  type ColorMatchEvaluation,
} from './rules.ts';

export interface ColorMatchUIState {
  readonly challenge: ColorMatchChallenge | null;
  readonly selected: RgbColor;
  readonly lastEvaluation: ColorMatchEvaluation | null;
  readonly validationError: string | null;
}

export interface ColorMatchController extends GameController {
  setChannel(
    ctx: GameModuleContext,
    channel: 'r' | 'g' | 'b',
    value: number,
    inputType?: InputType,
  ): void;
  submit(ctx: GameModuleContext, inputType?: InputType): void;
  getUIState(snapshot: GameEngineSnapshot): ColorMatchUIState;
  subscribeUI(listener: () => void): () => void;
}

const DEFAULT_RGB: RgbColor = Object.freeze({ r: 128, g: 128, b: 128 });

export function createColorMatchController(): ColorMatchController {
  let challenge: ColorMatchChallenge | null = null;
  let selected: RgbColor = DEFAULT_RGB;
  let lastEvaluation: ColorMatchEvaluation | null = null;
  let validationError: string | null = null;
  let hasSubmitted = false;

  const uiListeners = new Set<() => void>();
  const notifyUI = (): void => {
    for (const listener of uiListeners) {
      listener();
    }
  };

  return {
    prepare(ctx: GameModuleContext, seed?: GameResultSeed): void {
      challenge = generateColorMatchChallenge(seed);
      selected = challenge.initial;
      lastEvaluation = null;
      validationError = null;
      hasSubmitted = false;
      ctx.start();
      notifyUI();
    },

    setChannel(
      ctx: GameModuleContext,
      channel: 'r' | 'g' | 'b',
      value: number,
      inputType?: InputType,
    ): void {
      if (hasSubmitted || ctx.getSnapshot().session.state !== 'PLAYING') {
        return;
      }
      if (!isValidRgbChannel(value)) {
        validationError = 'Giá trị mỗi kênh RGB phải là số nguyên từ 0 đến 255.';
        notifyUI();
        return;
      }
      validationError = null;
      if (inputType) {
        ctx.setInputType?.(inputType);
      }
      selected = Object.freeze({
        ...selected,
        [channel]: value,
      });
      notifyUI();
    },

    submit(ctx: GameModuleContext, inputType?: InputType): void {
      if (!challenge || hasSubmitted) {
        return;
      }
      if (ctx.getSnapshot().session.state !== 'PLAYING') {
        return;
      }
      if (
        !isValidRgbChannel(selected.r) ||
        !isValidRgbChannel(selected.g) ||
        !isValidRgbChannel(selected.b)
      ) {
        validationError = 'Giá trị RGB không hợp lệ.';
        notifyUI();
        return;
      }

      hasSubmitted = true;
      validationError = null;
      const resolvedInput =
        inputType ??
        (ctx.getSnapshot().session.inputType === 'unknown'
          ? 'mouse'
          : ctx.getSnapshot().session.inputType);

      const evaluation = evaluateColorMatch(challenge.target, selected);
      lastEvaluation = evaluation;
      const feedback = getColorMatchFeedback(
        evaluation.rawError,
        evaluation.isPerfect,
      );

      ctx.complete({
        rawError: evaluation.rawError,
        scale: evaluation.scale,
        unit: COLOR_MATCH_UNIT,
        inputType: resolvedInput,
        summaryText: feedback,
        rawErrorDescription: evaluation.isPerfect
          ? 'Sai số RGB: 0,00 đơn vị'
          : `Sai số RGB: ${formatRgbDistance(evaluation.rawError)} đơn vị`,
        seed: challenge.seed,
        meta: {
          targetHex: evaluation.targetHex,
          selectedHex: evaluation.selectedHex,
          dR: evaluation.dR,
          dG: evaluation.dG,
          dB: evaluation.dB,
        },
      });
      notifyUI();
    },

    getUIState(): ColorMatchUIState {
      return {
        challenge,
        selected,
        lastEvaluation,
        validationError,
      };
    },

    subscribeUI(listener: () => void): () => void {
      uiListeners.add(listener);
      return () => {
        uiListeners.delete(listener);
      };
    },

    getActivePrompt(): string {
      return 'Điều chỉnh ba thanh đỏ, xanh lá và xanh dương để khớp màu mẫu.';
    },

    getActiveActionLabel(snapshot: GameEngineSnapshot): string | null {
      return snapshot.session.state === 'PLAYING' ? 'Xác nhận màu' : null;
    },

    dispose(): void {
      uiListeners.clear();
    },
  };
}
