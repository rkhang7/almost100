import type { GameDefinition } from '../../core/engine/index.ts';

export const PERFECT_ANGLE_ID = 'perfect-angle';
export const PERFECT_ANGLE_SLUG = 'perfect-angle';
export const PERFECT_ANGLE_LOGICAL_SIZE = 1000;

export const PERFECT_ANGLE_DEFINITION: GameDefinition = {
  id: PERFECT_ANGLE_ID,
  slug: PERFECT_ANGLE_SLUG,
  title: 'Ước lượng góc',
  description: 'Xoay tia thứ hai để tạo góc chính xác theo yêu cầu.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'tenth-deg',
  initialState: 'PLAYING',
  accentColor: '#f59e0b',
  supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'],
  defaultInputType: 'mouse',
  logicalSize: {
    width: PERFECT_ANGLE_LOGICAL_SIZE,
    height: PERFECT_ANGLE_LOGICAL_SIZE,
  },
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: () =>
    import('./PerfectAngleController.ts').then((mod) => mod.createPerfectAngleController),
};
