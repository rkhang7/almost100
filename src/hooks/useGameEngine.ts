'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GameEngine,
  createRoundSession,
  createSystemClock,
  type CancelReason,
  type GameClock,
  type GameController,
  type GameControllerFactory,
  type GameDefinition,
  type GameEngineSnapshot,
  type GameRenderSurface,
} from '../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../core/results/index.ts';
import {
  getSharedAppStorageSession,
  type StorageAdapter,
} from '../core/storage/index.ts';

export interface UseGameEngineOptions {
  readonly definition: GameDefinition;
  readonly controllerFactory?: GameControllerFactory | null;
  readonly storage?: StorageAdapter | null;
  readonly clock?: GameClock;
  readonly initialSeed?: GameResultSeed;
  readonly initialInputType?: InputType;
}

export interface UseGameEngineResult {
  readonly engine: GameEngine | null;
  readonly snapshot: GameEngineSnapshot;
  readonly controller: GameController | null;
  readonly retry: (seed?: GameResultSeed) => Promise<GameEngineSnapshot>;
  readonly cancel: (reason?: CancelReason) => boolean;
  readonly triggerActiveAction: () => void;
  readonly renderSurface: (surface: GameRenderSurface) => void;
}

function createPreMountSnapshot(
  definition: GameDefinition,
  initialInputType?: InputType,
  initialSeed?: GameResultSeed,
): GameEngineSnapshot {
  return {
    session: createRoundSession({
      definition,
      roundId: 0,
      inputType: initialInputType ?? definition.defaultInputType,
      seed: initialSeed,
      isPreparing: true,
    }),
    best: null,
    previousBest: null,
    previousAttempt: null,
    lastSaveOutcome: null,
    rawErrorDescription: null,
    storageStatus: {
      mode: 'memory',
      isPersistent: false,
      reason: 'unavailable',
    },
    persistResults: true,
    disposed: false,
  };
}

/**
 * React hook managing the `GameEngine` lifecycle, storage injection,
 * document visibility cancellation, and React 19 Strict Mode cleanup/recreation.
 */
export function useGameEngine(options: UseGameEngineOptions): UseGameEngineResult {
  const {
    definition,
    controllerFactory,
    storage,
    clock,
    initialSeed,
    initialInputType,
  } = options;

  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [controller, setController] = useState<GameController | null>(null);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot>(() =>
    createPreMountSnapshot(definition, initialInputType, initialSeed),
  );
  const engineRef = useRef<GameEngine | null>(null);

  useEffect(() => {
    let cancelled = false;
    let resolvedStorage: StorageAdapter;
    if (storage) {
      resolvedStorage = storage;
    } else {
      const sharedSession = getSharedAppStorageSession();
      sharedSession.ensureInitialized();
      resolvedStorage = sharedSession.getAdapter();
    }
    const resolvedClock = clock ?? createSystemClock();
    const initialController = controllerFactory ? controllerFactory() : null;

    const nextEngine = new GameEngine({
      definition,
      storage: resolvedStorage,
      clock: resolvedClock,
      controller: initialController,
      initialSeed,
      initialInputType,
    });

    engineRef.current = nextEngine;
    setEngine(nextEngine);
    setController(initialController);
    setSnapshot(nextEngine.getSnapshot());

    const unsubscribe = nextEngine.subscribe((nextSnapshot) => {
      if (!cancelled) {
        setSnapshot(nextSnapshot);
      }
    });

    const handleVisibilityChange = (): void => {
      if (typeof document !== 'undefined' && document.hidden) {
        nextEngine.cancel('TAB_HIDDEN');
      }
    };

    const handleWindowBlur = (): void => {
      nextEngine.cancel('WINDOW_BLUR');
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', handleWindowBlur);
    }

    if (!initialController && definition.loadController) {
      void definition
        .loadController()
        .then((factory) => {
          if (cancelled) {
            return;
          }
          const loadedController = factory();
          nextEngine.setController(loadedController);
          setController(loadedController);
          void nextEngine.prepare(initialSeed);
        })
        .catch(() => {
          if (!cancelled) {
            setController(null);
          }
        });
    } else {
      void nextEngine.prepare(initialSeed);
    }

    return () => {
      cancelled = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('blur', handleWindowBlur);
      }
      unsubscribe();
      nextEngine.dispose();
      if (engineRef.current === nextEngine) {
        engineRef.current = null;
      }
      setEngine(null);
      setController(null);
    };
  }, [
    definition,
    controllerFactory,
    storage,
    clock,
    initialSeed,
    initialInputType,
  ]);

  const retry = useCallback(
    (seed?: GameResultSeed): Promise<GameEngineSnapshot> => {
      const current = engineRef.current;
      if (!current) {
        return Promise.resolve(snapshot);
      }
      return current.retry(seed);
    },
    [snapshot],
  );

  const cancel = useCallback((reason: CancelReason = 'USER_CANCELLED'): boolean => {
    const current = engineRef.current;
    if (!current) {
      return false;
    }
    return current.cancel(reason);
  }, []);

  const triggerActiveAction = useCallback((): void => {
    engineRef.current?.triggerActiveAction();
  }, []);

  const renderSurface = useCallback((surface: GameRenderSurface): void => {
    engineRef.current?.render(surface);
  }, []);

  return {
    engine,
    snapshot,
    controller,
    retry,
    cancel,
    triggerActiveAction,
    renderSurface,
  };
}
