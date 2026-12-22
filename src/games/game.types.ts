import type {
  GameCompletionPayload,
  GameController,
  GameControllerFactory,
  GameDefinition,
  GameEngineSnapshot,
  GameImplementationStatus,
  GameModuleContext,
  GameSession,
  LogicalSize,
} from '../core/engine/index.ts';

export type {
  GameCompletionPayload,
  GameController,
  GameControllerFactory,
  GameDefinition,
  GameEngineSnapshot,
  GameImplementationStatus,
  GameModuleContext,
  GameSession,
  LogicalSize,
};

export type GameLookupResult =
  | { readonly found: true; readonly game: GameDefinition }
  | { readonly found: false; readonly query: string | number };

export interface GameRegistry {
  listGames(): readonly GameDefinition[];
  listByStatus(status: GameImplementationStatus): readonly GameDefinition[];
  getById(id: string): GameDefinition | undefined;
  getBySlug(slug: string): GameDefinition | undefined;
  getByLegacyIndex(legacyIndex: number): GameDefinition | undefined;
  lookupById(id: string): GameLookupResult;
  lookupBySlug(slug: string): GameLookupResult;
  hasGame(id: string): boolean;
  size(): number;
}
