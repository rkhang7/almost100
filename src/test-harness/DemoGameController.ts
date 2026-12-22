import type {
  GameController,
  GameDefinition,
  GameEngineSnapshot,
  GameKeyEvent,
  GameModuleContext,
  GamePointerEvent,
  GameRenderSurface,
} from '../core/engine/index.ts';
import type { GameResultSeed, InputType } from '../core/results/index.ts';
import { formatMilliseconds, formatSignedUnit } from '../core/scoring/index.ts';

export const HARNESS_READY_DEFINITION: GameDefinition = Object.freeze({
  id: 'engine-demo-ready',
  slug: 'engine-demo-ready',
  title: 'Kiểm thử Engine (READY)',
  description: 'Nhấn Bắt đầu hoặc chạm vào khung vẽ để thử nghiệm vòng đời lượt chơi.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'ms',
  initialState: 'READY',
  accentColor: '#c9b9ff',
  supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'] as const,
  defaultInputType: 'mouse',
  logicalSize: { width: 900, height: 900 },
  aspectMode: 'contain',
  implementationStatus: 'migrated',
});

export const HARNESS_PLAYING_DEFINITION: GameDefinition = Object.freeze({
  id: 'engine-demo-playing',
  slug: 'engine-demo-playing',
  title: 'Kiểm thử Engine (PLAYING)',
  description: 'Sẵn sàng nhận thao tác trực tiếp trên khung vẽ ngay sau khi chuẩn bị.',
  rulesVersion: 1,
  scoringVersion: 1,
  difficulty: 'standard',
  unit: 'grid-unit',
  initialState: 'PLAYING',
  accentColor: '#b2f5c8',
  supportedInputTypes: ['mouse', 'touch', 'pen', 'keyboard'] as const,
  defaultInputType: 'mouse',
  logicalSize: { width: 900, height: 900 },
  aspectMode: 'contain',
  implementationStatus: 'migrated',
});

interface TrailPoint {
  readonly x: number;
  readonly y: number;
}

export interface DemoControllerHooks {
  onStaleContextCaptured?(ctx: GameModuleContext): void;
}

/**
 * Deterministic demonstration controller used exclusively by the development-only
 * test harness to verify `GameEngine`, `InputAdapter`, `CanvasSurface`, and `GameShell`.
 */
export class DemoGameController implements GameController {
  private readonly hooks: DemoControllerHooks;
  private activeCtx: GameModuleContext | null = null;
  private pointerTrail: TrailPoint[] = [];
  private lastTapPoint: TrailPoint | null = null;
  private activePointerId: number | null = null;

  public constructor(hooks: DemoControllerHooks = {}) {
    this.hooks = hooks;
  }

  public prepare(ctx: GameModuleContext, _seed?: GameResultSeed): void {
    this.activeCtx = ctx;
    this.pointerTrail = [];
    this.lastTapPoint = null;
    this.activePointerId = null;
    this.hooks.onStaleContextCaptured?.(ctx);
    ctx.requestRender();
  }

  public getActivePrompt(snapshot: GameEngineSnapshot): string {
    if (snapshot.session.state === 'PLAYING') {
      return 'Đang chơi: kéo trên khung vẽ rồi thả, hoặc nhấn phím Space để chốt kết quả.';
    }
    return 'Nhấn Bắt đầu, nhấn Space, hoặc kéo trên khung vẽ để bắt đầu lượt.';
  }

  public getActiveActionLabel(snapshot: GameEngineSnapshot): string | null {
    if (snapshot.session.state === 'READY') {
      return 'Bắt đầu';
    }
    if (snapshot.session.state === 'PLAYING') {
      return 'Chốt mẫu';
    }
    return null;
  }

  public onActiveAction(ctx: GameModuleContext): void {
    const snap = ctx.getSnapshot();
    if (snap.session.state === 'READY') {
      ctx.start();
      ctx.requestRender();
      return;
    }
    if (snap.session.state === 'PLAYING') {
      ctx.complete({
        rawError: 37,
        scale: 10000,
        inputType: 'mouse',
        summaryText: 'Sai số mẫu 37 ms (mục tiêu 10.000 ms).',
        rawErrorDescription: `Sai số thô: ${formatMilliseconds(37)} / 10.000 ms`,
      });
    }
  }

  public onPointerDown(event: GamePointerEvent, ctx: GameModuleContext): void {
    const snap = ctx.getSnapshot();
    if (snap.session.state === 'READY') {
      if (!ctx.start()) {
        return;
      }
    }
    if (ctx.getSnapshot().session.state !== 'PLAYING') {
      return;
    }
    this.activePointerId = event.pointerId;
    this.pointerTrail = [{ x: event.logicalX, y: event.logicalY }];
    this.lastTapPoint = { x: event.logicalX, y: event.logicalY };
    ctx.requestRender();
  }

  public onPointerMove(event: GamePointerEvent, ctx: GameModuleContext): void {
    if (this.activePointerId !== event.pointerId) {
      return;
    }
    if (ctx.getSnapshot().session.state !== 'PLAYING') {
      return;
    }
    this.pointerTrail.push({ x: event.logicalX, y: event.logicalY });
    this.lastTapPoint = { x: event.logicalX, y: event.logicalY };
    ctx.requestRender();
  }

  public onPointerUp(event: GamePointerEvent, ctx: GameModuleContext): void {
    if (this.activePointerId !== event.pointerId) {
      return;
    }
    this.activePointerId = null;
    this.pointerTrail.push({ x: event.logicalX, y: event.logicalY });
    this.lastTapPoint = { x: event.logicalX, y: event.logicalY };

    const dx = Math.round(event.logicalX - 450);
    const dy = Math.round(event.logicalY - 450);
    const rawError = Math.hypot(dx, dy);

    ctx.complete({
      rawError,
      scale: 310,
      inputType: event.inputType,
      summaryText: `Chạm tại (${Math.round(event.logicalX)}, ${Math.round(event.logicalY)}) · Lệch ngang ${formatSignedUnit(dx)}, dọc ${formatSignedUnit(dy)}.`,
      rawErrorDescription: `Sai số thô: ${rawError.toFixed(2).replace('.', ',')} đơn vị / bán kính 310`,
    });
  }

  public onPointerCancel(_event: GamePointerEvent, ctx: GameModuleContext): void {
    this.activePointerId = null;
    this.pointerTrail = [];
    ctx.cancel('POINTER_CANCELLED');
  }

  public onKeyDown(event: GameKeyEvent, ctx: GameModuleContext): void {
    if (event.key !== ' ' && event.key !== 'Enter') {
      return;
    }
    const snap = ctx.getSnapshot();
    if (snap.session.state === 'READY') {
      ctx.start();
      ctx.requestRender();
      return;
    }
    if (snap.session.state === 'PLAYING') {
      ctx.complete({
        rawError: 25,
        scale: 10000,
        inputType: 'keyboard',
        summaryText: 'Hoàn tất bằng phím: sai số 25 ms.',
        rawErrorDescription: `Sai số thô: ${formatMilliseconds(25)} / 10.000 ms`,
      });
    }
  }

  public completeDeterministic(
    rawError: number,
    scale: number,
    inputType: InputType,
    summaryText: string,
    rawErrorDescription: string,
  ): void {
    if (!this.activeCtx) {
      return;
    }
    const snap = this.activeCtx.getSnapshot();
    if (snap.session.state === 'READY') {
      this.activeCtx.start();
    }
    this.activeCtx.complete({
      rawError,
      scale,
      inputType,
      summaryText,
      rawErrorDescription,
    });
  }

  public invalidateCurrentAttempt(message: string): void {
    if (!this.activeCtx) {
      return;
    }
    const snap = this.activeCtx.getSnapshot();
    if (snap.session.state === 'READY') {
      this.activeCtx.start();
    }
    this.activeCtx.invalidateToReady(message);
  }

  public render(surface: GameRenderSurface, snapshot: GameEngineSnapshot): void {
    const ctx = surface.context as CanvasRenderingContext2D | null;
    if (!ctx) {
      return;
    }

    const { logicalWidth, logicalHeight } = surface;
    const cx = logicalWidth / 2;
    const cy = logicalHeight / 2;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Reference circle (logical 900x900)
    ctx.beginPath();
    ctx.arc(cx, cy, 310, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(100, 52, 220, 0.08)';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#6434dc';
    ctx.stroke();

    // Target center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#231a42';
    ctx.fill();

    // Trail
    if (this.pointerTrail.length > 0) {
      ctx.beginPath();
      ctx.moveTo(this.pointerTrail[0].x, this.pointerTrail[0].y);
      for (let i = 1; i < this.pointerTrail.length; i += 1) {
        ctx.lineTo(this.pointerTrail[i].x, this.pointerTrail[i].y);
      }
      ctx.strokeStyle = '#ff935f';
      ctx.lineWidth = 10;
      ctx.stroke();
    }

    if (this.lastTapPoint) {
      ctx.beginPath();
      ctx.arc(this.lastTapPoint.x, this.lastTapPoint.y, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#ff744e';
      ctx.fill();
    }

    // State badge on canvas for visual verification
    ctx.fillStyle = '#231a42';
    ctx.font = 'bold 34px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(snapshot.session.state, cx, 90);
    ctx.font = '24px Arial';
    ctx.fillText(`Round #${snapshot.session.roundId}`, cx, 132);
  }

  public dispose(): void {
    this.activeCtx = null;
    this.pointerTrail = [];
    this.lastTapPoint = null;
    this.activePointerId = null;
  }
}
