import type { GameDefinition } from '../../core/engine/index.ts';
import type { InputType } from '../../core/results/index.ts';

export const PERFECT_FILL_LOGICAL_WIDTH = 520;
export const PERFECT_FILL_LOGICAL_HEIGHT = 480;

export const PERFECT_FILL_DEFINITION: GameDefinition = Object.freeze({
  id: 'perfect-fill',
  slug: 'perfect-fill',
  title: 'Đổ đầy chính xác',
  description: 'Nhấn giữ để đổ nước vào bình và thả đúng lúc đạt thể tích yêu cầu.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'Trung bình',
  unit: 'vol',
  initialState: 'READY',
  accentColor: '#06b6d4',
  supportedInputTypes: Object.freeze(['mouse', 'touch', 'pen', 'keyboard'] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({
    width: PERFECT_FILL_LOGICAL_WIDTH,
    height: PERFECT_FILL_LOGICAL_HEIGHT,
  }),
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./PerfectFillController.ts');
    return () => mod.createPerfectFillController();
  },
});
