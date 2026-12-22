import { deepFreeze, type GameDefinition, type GameImplementationStatus } from '../core/engine/index.ts';
import type { GameLookupResult, GameRegistry } from './game.types.ts';

function validateNonEmptyTrimmed(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${label} must be a string`);
  }
  if (value.length === 0 || value.trim() !== value) {
    throw new RangeError(`${label} must be a non-empty trimmed string`);
  }
  return value;
}

function cloneAndFreezeDefinition(definition: GameDefinition): GameDefinition {
  const base: GameDefinition = {
    id: definition.id,
    slug: definition.slug,
    title: definition.title,
    description: definition.description,
    rulesVersion: definition.rulesVersion,
    scoringVersion: definition.scoringVersion,
    difficulty: definition.difficulty,
    unit: definition.unit,
    initialState: definition.initialState,
    accentColor: definition.accentColor,
    supportedInputTypes: [...definition.supportedInputTypes],
    defaultInputType: definition.defaultInputType,
    logicalSize: { ...definition.logicalSize },
    implementationStatus: definition.implementationStatus,
    ...(definition.aspectMode !== undefined ? { aspectMode: definition.aspectMode } : {}),
    ...(definition.legacyIndex !== undefined ? { legacyIndex: definition.legacyIndex } : {}),
    ...(definition.prototypeUrl !== undefined ? { prototypeUrl: definition.prototypeUrl } : {}),
    ...(definition.loadController !== undefined
      ? { loadController: definition.loadController }
      : {}),
  };

  return deepFreeze(base);
}

function validateGameDefinition(definition: GameDefinition): GameDefinition {
  validateNonEmptyTrimmed(definition.id, 'GameDefinition.id');
  validateNonEmptyTrimmed(definition.slug, 'GameDefinition.slug');
  validateNonEmptyTrimmed(definition.title, 'GameDefinition.title');
  validateNonEmptyTrimmed(definition.description, 'GameDefinition.description');
  validateNonEmptyTrimmed(definition.difficulty, 'GameDefinition.difficulty');
  validateNonEmptyTrimmed(definition.unit, 'GameDefinition.unit');
  validateNonEmptyTrimmed(definition.accentColor, 'GameDefinition.accentColor');

  if (!Number.isSafeInteger(definition.rulesVersion) || definition.rulesVersion < 1) {
    throw new RangeError('GameDefinition.rulesVersion must be a positive safe integer');
  }
  if (!Number.isSafeInteger(definition.scoringVersion) || definition.scoringVersion < 1) {
    throw new RangeError('GameDefinition.scoringVersion must be a positive safe integer');
  }
  if (definition.initialState !== 'READY' && definition.initialState !== 'PLAYING') {
    throw new RangeError('GameDefinition.initialState must be READY or PLAYING');
  }
  if (
    !Number.isFinite(definition.logicalSize.width) ||
    definition.logicalSize.width <= 0 ||
    !Number.isFinite(definition.logicalSize.height) ||
    definition.logicalSize.height <= 0
  ) {
    throw new RangeError('GameDefinition.logicalSize dimensions must be finite and > 0');
  }
  if (definition.supportedInputTypes.length === 0) {
    throw new RangeError('GameDefinition.supportedInputTypes must not be empty');
  }
  if (!definition.supportedInputTypes.includes(definition.defaultInputType)) {
    throw new RangeError('GameDefinition.defaultInputType must be in supportedInputTypes');
  }
  if (definition.legacyIndex !== undefined) {
    if (!Number.isSafeInteger(definition.legacyIndex) || definition.legacyIndex < 0) {
      throw new RangeError('GameDefinition.legacyIndex must be a non-negative safe integer');
    }
  }
  if (
    definition.implementationStatus !== 'prototype' &&
    definition.implementationStatus !== 'migrated'
  ) {
    throw new RangeError(
      'GameDefinition.implementationStatus must be prototype or migrated',
    );
  }

  return cloneAndFreezeDefinition(definition);
}

/**
 * Creates an immutable, deterministic `GameRegistry` enforcing unique IDs,
 * unique slugs, and unique optional legacy indexes without prototype-key hazards.
 */
export function createGameRegistry(
  definitions: readonly GameDefinition[],
): GameRegistry {
  const ordered: GameDefinition[] = [];
  const byId = new Map<string, GameDefinition>();
  const bySlug = new Map<string, GameDefinition>();
  const byLegacyIndex = new Map<number, GameDefinition>();

  for (const rawDef of definitions) {
    const def = validateGameDefinition(rawDef);

    if (byId.has(def.id)) {
      throw new Error(`Duplicate game id in registry: "${def.id}"`);
    }
    if (bySlug.has(def.slug)) {
      throw new Error(`Duplicate game slug in registry: "${def.slug}"`);
    }
    if (def.legacyIndex !== undefined && byLegacyIndex.has(def.legacyIndex)) {
      throw new Error(
        `Duplicate game legacyIndex in registry: ${def.legacyIndex}`,
      );
    }

    byId.set(def.id, def);
    bySlug.set(def.slug, def);
    if (def.legacyIndex !== undefined) {
      byLegacyIndex.set(def.legacyIndex, def);
    }
    ordered.push(def);
  }

  Object.freeze(ordered);

  return {
    listGames(): readonly GameDefinition[] {
      return ordered;
    },
    listByStatus(status: GameImplementationStatus): readonly GameDefinition[] {
      return Object.freeze(
        ordered.filter((entry) => entry.implementationStatus === status),
      );
    },
    getById(id: string): GameDefinition | undefined {
      if (typeof id !== 'string' || id.length === 0) {
        return undefined;
      }
      return byId.get(id);
    },
    getBySlug(slug: string): GameDefinition | undefined {
      if (typeof slug !== 'string' || slug.length === 0) {
        return undefined;
      }
      return bySlug.get(slug);
    },
    getByLegacyIndex(legacyIndex: number): GameDefinition | undefined {
      if (typeof legacyIndex !== 'number' || !Number.isSafeInteger(legacyIndex)) {
        return undefined;
      }
      return byLegacyIndex.get(legacyIndex);
    },
    lookupById(id: string): GameLookupResult {
      const game = this.getById(id);
      return game ? { found: true, game } : { found: false, query: id };
    },
    lookupBySlug(slug: string): GameLookupResult {
      const game = this.getBySlug(slug);
      return game ? { found: true, game } : { found: false, query: slug };
    },
    hasGame(id: string): boolean {
      return this.getById(id) !== undefined;
    },
    size(): number {
      return ordered.length;
    },
  };
}

/**
 * Authoritative metadata definitions for the initial 3 Almost100 games.
 * All three remain running via `public/prototype.html` until P3-03..P3-06.
 */
export const CORE_GAME_DEFINITIONS: readonly GameDefinition[] = Object.freeze([
  {
    id: 'perfect-circle',
    slug: 'perfect-circle',
    title: 'Vẽ vòng tròn',
    description: 'Vẽ một vòng thật tròn quanh chấm giữa, chỉ bằng một nét.',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    unit: 'radius-ratio',
    initialState: 'READY',
    accentColor: '#ffb5d7',
    supportedInputTypes: ['mouse', 'touch', 'pen'],
    defaultInputType: 'mouse',
    logicalSize: { width: 900, height: 900 },
    aspectMode: 'contain',
    legacyIndex: 0,
    implementationStatus: 'prototype',
    prototypeUrl: 'prototype.html?view=0',
  },
  {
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
    supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'],
    defaultInputType: 'mouse',
    logicalSize: { width: 900, height: 900 },
    aspectMode: 'contain',
    legacyIndex: 1,
    implementationStatus: 'prototype',
    prototypeUrl: 'prototype.html?view=1',
  },
  {
    id: 'perfect-second',
    slug: 'perfect-second',
    title: 'Đếm 10 giây',
    description: 'Tự đếm trong đầu rồi dừng đồng hồ ở đúng 10 giây.',
    rulesVersion: 1,
    scoringVersion: 1,
    difficulty: 'standard',
    unit: 'ms',
    initialState: 'READY',
    accentColor: '#c9b9ff',
    supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'],
    defaultInputType: 'mouse',
    logicalSize: { width: 900, height: 900 },
    aspectMode: 'contain',
    legacyIndex: 2,
    implementationStatus: 'prototype',
    prototypeUrl: 'prototype.html?view=2',
  },
]);

export const defaultGameRegistry: GameRegistry = createGameRegistry(
  CORE_GAME_DEFINITIONS,
);

export function listGames(): readonly GameDefinition[] {
  return defaultGameRegistry.listGames();
}

export function getGameById(id: string): GameDefinition | undefined {
  return defaultGameRegistry.getById(id);
}

export function getGameBySlug(slug: string): GameDefinition | undefined {
  return defaultGameRegistry.getBySlug(slug);
}

export function getGameByLegacyIndex(
  legacyIndex: number,
): GameDefinition | undefined {
  return defaultGameRegistry.getByLegacyIndex(legacyIndex);
}
