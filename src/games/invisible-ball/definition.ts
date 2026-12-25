import type { GameDefinition } from '../../core/engine/index.ts';
import type { InputType } from '../../core/results/index.ts';

export const INVISIBLE_BALL_LOGICAL_WIDTH = 800;
export const INVISIBLE_BALL_LOGICAL_HEIGHT = 360;

export const INVISIBLE_BALL_DEFINITION: GameDefinition = Object.freeze({
  id: 'invisible-ball',
  slug: 'invisible-ball',
  title: 'Quả bóng vô hình',
  description: 'Quan sát tốc độ bóng rồi nhấn đúng lúc tâm bóng chạm vạch đích sau màn che.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'Khó',
  unit: 'ms',
  initialState: 'READY',
  accentColor: '#0ea5e9',
  supportedInputTypes: Object.freeze(['mouse', 'touch', 'pen', 'keyboard'] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({
    width: INVISIBLE_BALL_LOGICAL_WIDTH,
    height: INVISIBLE_BALL_LOGICAL_HEIGHT,
  }),
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./InvisibleBallController.ts');
    return () => mod.createInvisibleBallController();
  },
});
