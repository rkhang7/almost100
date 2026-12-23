import type { GameDefinition } from '../../core/engine/index.ts';

export const PERFECT_SECOND_DEFINITION: GameDefinition = Object.freeze({
  id: 'perfect-second',
  slug: 'perfect-second',
  title: 'Đếm 10 giây',
  description: 'Không nhìn đồng hồ. Bạn có thể dừng đúng lúc?',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'ms',
  initialState: 'READY',
  accentColor: '#c9b9ff',
  supportedInputTypes: Object.freeze(['mouse', 'touch', 'pen', 'keyboard'] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({ width: 900, height: 900 }),
  aspectMode: 'contain',
  legacyIndex: 2,
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./index.ts');
    return () => mod.createPerfectSecondController();
  },
});
