import type { GameDefinition } from '../../core/engine/index.ts';

export const PERFECT_CIRCLE_DEFINITION: GameDefinition = Object.freeze({
  id: 'perfect-circle',
  slug: 'perfect-circle',
  title: 'Vẽ vòng tròn',
  description: 'Một nét thôi. Bạn có thể vẽ tròn đến đâu?',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'grid-unit',
  initialState: 'READY',
  accentColor: '#ffb5d7',
  supportedInputTypes: Object.freeze(['mouse', 'touch', 'pen'] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({ width: 1000, height: 1000 }),
  aspectMode: 'contain',
  legacyIndex: 0,
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./index.ts');
    return () => mod.createPerfectCircleController();
  },
});
