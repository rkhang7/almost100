import type { GameDefinition } from '../../core/engine/index.ts';

export const PERFECT_LINE_ID = 'perfect-line';
export const PERFECT_LINE_SLUG = 'perfect-line';
export const PERFECT_LINE_LOGICAL_SIZE = 1000;

export const PERFECT_LINE_DEFINITION: GameDefinition = {
  id: PERFECT_LINE_ID,
  slug: PERFECT_LINE_SLUG,
  title: 'Vẽ đường thẳng',
  description: 'Vẽ một nét thẳng liên tục từ điểm A đến điểm B.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'px',
  initialState: 'PLAYING',
  accentColor: '#3b82f6',
  supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'],
  defaultInputType: 'mouse',
  logicalSize: {
    width: PERFECT_LINE_LOGICAL_SIZE,
    height: PERFECT_LINE_LOGICAL_SIZE,
  },
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: () =>
    import('./PerfectLineController.ts').then((mod) => mod.createPerfectLineController),
};
