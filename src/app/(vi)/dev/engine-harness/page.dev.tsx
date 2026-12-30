'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { GameShell } from '../../../../components/game/index.ts';
import type { GameModuleContext } from '../../../../core/engine/index.ts';
import {
  LocalStorageAdapter,
  MemoryStorageAdapter,
  STORAGE_KEY_V2,
  type KeyValueStorage,
  type StorageAdapter,
} from '../../../../core/storage/index.ts';
import { useGameEngine } from '../../../../hooks/useGameEngine.ts';
import {
  DemoGameController,
  HARNESS_PLAYING_DEFINITION,
  HARNESS_READY_DEFINITION,
} from '../../../../test-harness/DemoGameController.ts';

type StorageModePreset = 'local' | 'memory' | 'quota';

function createQuotaFailingStorage(): KeyValueStorage {
  const backing = new Map<string, string>();
  return {
    getItem(key) {
      return backing.get(key) ?? null;
    },
    setItem() {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    },
    removeItem(key) {
      backing.delete(key);
    },
  };
}

export default function EngineHarnessPage() {
  const [modePreset, setModePreset] = useState<'ready' | 'playing'>('ready');
  const [storagePreset, setStoragePreset] = useState<StorageModePreset>('local');
  const [editableValue, setEditableValue] = useState('');
  const [staleAttemptStatus, setStaleAttemptStatus] = useState<string>('none');

  const controllerRef = useRef<DemoGameController | null>(null);
  const staleCtxRef = useRef<GameModuleContext | null>(null);

  const definition =
    modePreset === 'playing'
      ? HARNESS_PLAYING_DEFINITION
      : HARNESS_READY_DEFINITION;

  const storage: StorageAdapter = useMemo(() => {
    if (storagePreset === 'memory') {
      return new MemoryStorageAdapter();
    }
    if (storagePreset === 'quota') {
      return new LocalStorageAdapter({ storage: createQuotaFailingStorage() });
    }
    return new LocalStorageAdapter();
  }, [storagePreset]);

  const controllerFactory = useCallback(() => {
    const ctrl = new DemoGameController({
      onStaleContextCaptured(ctx) {
        if (!staleCtxRef.current) {
          staleCtxRef.current = ctx;
        }
      },
    });
    controllerRef.current = ctrl;
    return ctrl;
  }, []);

  const { engine, snapshot, controller, retry, cancel, triggerActiveAction } =
    useGameEngine({
      definition,
      controllerFactory,
      storage,
    });

  const handleCaptureStaleRound = (): void => {
    if (engine) {
      staleCtxRef.current = engine.getRoundContext();
      setStaleAttemptStatus(`captured:${staleCtxRef.current.roundId}`);
    }
  };

  const handleFireStaleCallback = (): void => {
    const staleCtx = staleCtxRef.current;
    if (!staleCtx) {
      setStaleAttemptStatus('no-captured-context');
      return;
    }
    const outcome = staleCtx.complete({
      rawError: 0,
      scale: 10000,
      inputType: 'mouse',
      summaryText: 'Stale late callback',
    });
    setStaleAttemptStatus(
      outcome.accepted ? 'accepted-unexpected' : `rejected:${outcome.reason}`,
    );
  };

  const handleSimulateConflict = (): void => {
    if (typeof window === 'undefined') {
      return;
    }
    const fakeExternalDoc = JSON.stringify({
      schemaVersion: 2,
      groups: [],
    });
    window.localStorage.setItem(STORAGE_KEY_V2, fakeExternalDoc);
  };

  const harnessToolbar = (
    <section
      aria-label="Test harness controls"
      data-testid="harness-controls"
      style={{
        marginTop: '14px',
        padding: '12px',
        border: '2px dashed #231a42',
        borderRadius: '16px',
        background: '#fffdf6',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        fontSize: '13px',
      }}
    >
      <div data-testid="harness-meta">
        State: <strong>{snapshot.session.state}</strong> Â· Round:{' '}
        <strong data-testid="harness-round-id">{snapshot.session.roundId}</strong> Â·
        Stale: <strong data-testid="harness-stale-status">{staleAttemptStatus}</strong>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        <button
          type="button"
          data-testid="harness-mode-ready"
          onClick={() => setModePreset('ready')}
        >
          Mode READY
        </button>
        <button
          type="button"
          data-testid="harness-mode-playing"
          onClick={() => setModePreset('playing')}
        >
          Mode PLAYING
        </button>
        <button
          type="button"
          data-testid="harness-complete-perfect"
          onClick={() =>
            controllerRef.current?.completeDeterministic(
              0,
              10000,
              'mouse',
              'Thá»i gian 10,000 s Â· ChÃ­nh xÃ¡c 10 giÃ¢y.',
              'Sai sá»‘ thÃ´: 0 ms / 10.000 ms',
            )
          }
        >
          Complete Perfect
        </button>
        <button
          type="button"
          data-testid="harness-complete-imperfect"
          onClick={() =>
            controllerRef.current?.completeDeterministic(
              37,
              10000,
              'mouse',
              'Thá»i gian 10,037 s Â· Muá»™n 37 ms.',
              'Sai sá»‘ thÃ´: 37 ms / 10.000 ms',
            )
          }
        >
          Complete 99.63%
        </button>
        <button
          type="button"
          data-testid="harness-complete-improved"
          onClick={() =>
            controllerRef.current?.completeDeterministic(
              12,
              10000,
              'mouse',
              'Thá»i gian 10,012 s Â· Muá»™n 12 ms.',
              'Sai sá»‘ thÃ´: 12 ms / 10.000 ms',
            )
          }
        >
          Complete 99.88%
        </button>
        <button
          type="button"
          data-testid="harness-complete-tie-looser"
          onClick={() =>
            controllerRef.current?.completeDeterministic(
              0.8,
              10000,
              'mouse',
              'Thá»i gian 10,001 s Â· Muá»™n 0,8 ms.',
              'Sai sá»‘ thÃ´: 0,8 ms / 10.000 ms',
            )
          }
        >
          Complete 99.99% (0.8ms)
        </button>
        <button
          type="button"
          data-testid="harness-complete-tie-tighter"
          onClick={() =>
            controllerRef.current?.completeDeterministic(
              0.2,
              10000,
              'mouse',
              'Thá»i gian â‰ˆ 10,000 s Â· Muá»™n 0,2 ms.',
              'Sai sá»‘ thÃ´: 0,2 ms / 10.000 ms',
            )
          }
        >
          Complete 99.99% (0.2ms)
        </button>
        <button
          type="button"
          data-testid="harness-invalidate-ready"
          onClick={() =>
            controllerRef.current?.invalidateCurrentAttempt(
              'NÃ©t váº½ chÆ°a há»£p lá»‡. HÃ£y thá»­ láº¡i.',
            )
          }
        >
          Invalidate to READY
        </button>
        <button
          type="button"
          data-testid="harness-capture-stale"
          onClick={handleCaptureStaleRound}
        >
          Capture Round
        </button>
        <button
          type="button"
          data-testid="harness-fire-stale"
          onClick={handleFireStaleCallback}
        >
          Fire Stale Callback
        </button>
        <button
          type="button"
          data-testid="harness-storage-local"
          onClick={() => setStoragePreset('local')}
        >
          Storage Local
        </button>
        <button
          type="button"
          data-testid="harness-storage-memory"
          onClick={() => setStoragePreset('memory')}
        >
          Storage Memory
        </button>
        <button
          type="button"
          data-testid="harness-storage-quota"
          onClick={() => setStoragePreset('quota')}
        >
          Storage Quota Fail
        </button>
        <button
          type="button"
          data-testid="harness-simulate-conflict"
          onClick={handleSimulateConflict}
        >
          Simulate Conflict
        </button>
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>Editable control:</span>
        <input
          type="text"
          data-testid="harness-editable-input"
          value={editableValue}
          onChange={(e) => setEditableValue(e.target.value)}
          placeholder="Type Space or Enter here"
          style={{
            border: '2px solid #231a42',
            borderRadius: '8px',
            padding: '6px 10px',
            minHeight: '44px',
          }}
        />
      </label>
    </section>
  );

  return (
    <GameShell
      definition={definition}
      engine={engine}
      snapshot={snapshot}
      controller={controller}
      onRetry={() => {
        void retry();
      }}
      onCancel={(reason) => {
        cancel(reason);
      }}
      onActiveAction={triggerActiveAction}
      extraPanelContent={harnessToolbar}
    />
  );
}
