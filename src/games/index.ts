export {
  CORE_GAME_DEFINITIONS,
  createGameRegistry,
  defaultGameRegistry,
  getGameById,
  getGameByLegacyIndex,
  getGameBySlug,
  listGames,
} from './registry.ts';
export type {
  GameCompletionPayload,
  GameController,
  GameControllerFactory,
  GameDefinition,
  GameEngineSnapshot,
  GameImplementationStatus,
  GameLookupResult,
  GameModuleContext,
  GameRegistry,
  GameSession,
  LogicalSize,
} from './game.types.ts';
