import type { GameDefinition } from '../../core/engine/index.ts';

export const SPLIT_IN_HALF_ID = 'split-in-half';
export const SPLIT_IN_HALF_SLUG = 'split-in-half';
export const SPLIT_IN_HALF_LOGICAL_SIZE = 1000;

export const SPLIT_IN_HALF_DEFINITION: GameDefinition = {
  id: SPLIT_IN_HALF_ID,
  slug: SPLIT_IN_HALF_SLUG,
  title: 'Chia đôi hình',
  description: 'Kẻ một đường thẳng chia đa giác thành hai phần có diện tích bằng nhau.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'area-diff',
  initialState: 'PLAYING',
  accentColor: '#10b981',
  supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'],
  defaultInputType: 'mouse',
  logicalSize: {
    width: SPLIT_IN_HALF_LOGICAL_SIZE,
    height: SPLIT_IN_HALF_LOGICAL_SIZE,
  },
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: () =>
    import('./SplitInHalfController.ts').then((mod) => mod.createSplitInHalfController),
};
