import type { GameDefinition } from '../../core/engine/index.ts';

export const SAME_SIZE_GAME_ID = 'same-size';
export const SAME_SIZE_UNIT = 'radius-px';
export const SAME_SIZE_LOGICAL_SIZE = 1000;

export const SAME_SIZE_DEFINITION: GameDefinition = Object.freeze({
  id: SAME_SIZE_GAME_ID,
  slug: 'same-size',
  title: 'Ghi nhớ kích thước',
  description: 'Quan sát hình tròn mẫu trong 2 giây rồi kéo thanh chỉnh hình tròn mới cho bằng đúng kích thước.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'Khó',
  unit: SAME_SIZE_UNIT,
  initialState: 'READY',
  accentColor: '#a78bfa',
  supportedInputTypes: Object.freeze(['mouse', 'touch', 'pen', 'keyboard'] as const),
  defaultInputType: 'mouse',
  logicalSize: Object.freeze({
    width: SAME_SIZE_LOGICAL_SIZE,
    height: SAME_SIZE_LOGICAL_SIZE,
  }),
  aspectMode: 'contain',
  implementationStatus: 'migrated',
  loadController: async () => {
    const mod = await import('./SameSizeController.ts');
    return () => mod.createSameSizeController();
  },
});
