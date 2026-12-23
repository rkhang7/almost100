import type { GameDefinition } from '../../core/engine/index.ts';

export const FIND_CENTER_DEFINITION: GameDefinition = Object.freeze({
  id: 'find-center',
  slug: 'find-center',
  title: 'Tìm tâm',
  description: 'Dùng mắt ước lượng và chạm đúng tâm của hình tròn.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'grid-unit',
  initialState: 'PLAYING',
  accentColor: '#b2f5c8',
  supportedInputTypes: Object.freeze([
    'mouse',
    'touch',
    'pen',
    'keyboard',
  ] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({ width: 1000, height: 1000 }),
  aspectMode: 'contain',
  legacyIndex: 1,
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./index.ts');
    return () => mod.createFindCenterController();
  },
});
