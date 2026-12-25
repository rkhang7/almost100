import type { GameDefinition } from '../../core/engine/index.ts';

export const COLOR_MATCH_GAME_ID = 'color-match';
export const COLOR_MATCH_UNIT = 'rgb-distance';

export const COLOR_MATCH_DEFINITION: GameDefinition = Object.freeze({
  id: COLOR_MATCH_GAME_ID,
  slug: 'color-match',
  title: 'Pha màu',
  description: 'Điều chỉnh ba thanh RGB để pha ra màu trùng khớp tuyệt đối với ô màu mẫu.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'Trung bình',
  unit: COLOR_MATCH_UNIT,
  initialState: 'PLAYING',
  accentColor: '#f472b6',
  supportedInputTypes: Object.freeze(['mouse', 'touch', 'pen', 'keyboard'] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({ width: 640, height: 320 }),
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./ColorMatchController.ts');
    return () => mod.createColorMatchController();
  },
});
