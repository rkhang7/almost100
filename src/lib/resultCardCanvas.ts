import {
  RESULT_CARD_PALETTE,
  RESULT_CARD_SIZE,
  computeResultCardLayout,
  wrapCardText,
} from './resultCardLayout.ts';

export interface ResultCardData {
  readonly gameId: string;
  readonly gameTitle: string;
  readonly formattedScore: string;
  readonly feedbackText: string;
  readonly measuredSummary: string;
  readonly accentColor?: string;
  /** Optional safe challenge code (never contains target coordinates). */
  readonly challengeCode?: string | null;
  /** Optional G03 timing deviation in ms for the card illustration. */
  readonly timingDeltaMs?: number | null;
  /** Optional G01 drawing canvas snapshot (data URL) if already completed. */
  readonly drawingDataUrl?: string | null;
  /** Optional G09 Color Match completed HEX codes for card illustration. */
  readonly targetHex?: string | null;
  readonly selectedHex?: string | null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDefaultIllustration(
  ctx: CanvasRenderingContext2D,
  data: ResultCardData,
  box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
): void {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  ctx.save();
  drawRoundedRect(ctx, box.x, box.y, box.width, box.height, 36);
  ctx.fillStyle = RESULT_CARD_PALETTE.lilac;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
  ctx.stroke();

  if (data.gameId === 'perfect-second') {
    // Draw a stylized 10-second clock + deviation bar
    ctx.beginPath();
    ctx.arc(cx, cy - 28, 76, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 28);
    ctx.lineTo(cx, cy - 78);
    ctx.moveTo(cx, cy - 28);
    ctx.lineTo(cx + 38, cy - 10);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = RESULT_CARD_PALETTE.purple;
    ctx.stroke();

    // Deviation bar at bottom of box
    const barW = box.width - 120;
    const barX = cx - barW / 2;
    const barY = cy + 88;
    drawRoundedRect(ctx, barX, barY, barW, 20, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();

    const delta = data.timingDeltaMs ?? 0;
    const range = Math.max(100, Math.abs(delta) * 1.25);
    const norm = Math.min(1, Math.max(0, 0.5 + delta / (2 * range)));
    const mx = barX + barW * norm;

    ctx.beginPath();
    ctx.moveTo(cx, barY - 10);
    ctx.lineTo(cx, barY + 30);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#15803d';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, barY + 10, 13, 0, Math.PI * 2);
    ctx.fillStyle =
      delta === 0 ? '#15803d' : delta < 0 ? '#2563eb' : '#ea580c';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();
  } else if (data.gameId === 'find-center') {
    // Generic non-leaking target illustration (never draws challenge answer coords)
    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = RESULT_CARD_PALETTE.purple;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx + 24, cy);
    ctx.moveTo(cx, cy - 24);
    ctx.lineTo(cx, cy + 24);
    ctx.lineWidth = 5;
    ctx.strokeStyle = RESULT_CARD_PALETTE.coral;
    ctx.stroke();
  } else if (data.gameId === 'color-match' && data.targetHex && data.selectedHex) {
    // Side-by-side flat sRGB swatches matching exact completed colors
    const swW = 190;
    const swH = 190;
    const gap = 36;
    const leftX = cx - swW - gap / 2;
    const rightX = cx + gap / 2;
    const sy = cy - swH / 2;

    drawRoundedRect(ctx, leftX, sy, swW, swH, 24);
    ctx.fillStyle = data.targetHex;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();

    drawRoundedRect(ctx, rightX, sy, swW, swH, 24);
    ctx.fillStyle = data.selectedHex;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();
  } else if (data.gameId === 'same-size') {
    ctx.beginPath();
    ctx.arc(cx, cy, 94, 0, Math.PI * 2);
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 6;
    ctx.strokeStyle = RESULT_CARD_PALETTE.purple;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(cx, cy, 76, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ea580c';
    ctx.stroke();
  } else if (data.gameId === 'split-in-half') {
    drawRoundedRect(ctx, cx - 108, cy - 82, 216, 164, 18);
    ctx.fillStyle = '#a7f3d0';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 96);
    ctx.lineTo(cx, cy + 96);
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#059669';
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (data.gameId === 'perfect-line') {
    ctx.beginPath();
    ctx.moveTo(cx - 120, cy + 50);
    ctx.lineTo(cx + 120, cy - 50);
    ctx.lineWidth = 9;
    ctx.strokeStyle = RESULT_CARD_PALETTE.purple;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 120, cy + 50, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 120, cy - 50, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.stroke();
  } else if (data.gameId === 'perfect-angle') {
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy + 55);
    ctx.lineTo(cx + 95, cy + 55);
    ctx.moveTo(cx - 70, cy + 55);
    ctx.lineTo(cx + 35, cy - 68);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 70, cy + 55, 58, -0.85, 0);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();
  } else if (data.gameId === 'invisible-ball') {
    drawRoundedRect(ctx, cx - 140, cy - 62, 280, 124, 20);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
    ctx.stroke();
    drawRoundedRect(ctx, cx - 10, cy - 72, 118, 144, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 68, cy - 84);
    ctx.lineTo(cx + 68, cy + 84);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f43f5e';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 76, cy, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();
  } else if (data.gameId === 'perfect-fill') {
    ctx.beginPath();
    ctx.moveTo(cx - 76, cy - 92);
    ctx.lineTo(cx + 76, cy - 92);
    ctx.lineTo(cx + 52, cy + 92);
    ctx.lineTo(cx - 52, cy + 92);
    ctx.closePath();
    ctx.fillStyle = '#ecfeff';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0e7490';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 60, cy + 6);
    ctx.lineTo(cx + 60, cy + 6);
    ctx.lineTo(cx + 50, cy + 89);
    ctx.lineTo(cx - 50, cy + 89);
    ctx.closePath();
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
  } else {
    // G01 fallback circle illustration
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = RESULT_CARD_PALETTE.purple;
    ctx.stroke();
  }

  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Renders a 1080x1080 branded Almost100 PNG result card using browser-native
 * Canvas APIs. Returns both the Blob and a data URL for preview.
 */
export async function renderResultCardPng(
  data: ResultCardData,
): Promise<{ readonly blob: Blob; readonly dataUrl: string }> {
  const layout = computeResultCardLayout();
  const canvas = document.createElement('canvas');
  canvas.width = RESULT_CARD_SIZE;
  canvas.height = RESULT_CARD_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  // Background
  ctx.fillStyle = RESULT_CARD_PALETTE.background;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Decorative corners
  ctx.fillStyle = RESULT_CARD_PALETTE.yellow;
  ctx.beginPath();
  ctx.arc(90, 90, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = RESULT_CARD_PALETTE.mint;
  ctx.beginPath();
  ctx.arc(layout.width - 90, layout.height - 90, 64, 0, Math.PI * 2);
  ctx.fill();

  // Main card with bold playful offset shadow
  ctx.save();
  drawRoundedRect(
    ctx,
    layout.cardX + 12,
    layout.cardY + 12,
    layout.cardWidth,
    layout.cardHeight,
    layout.cardRadius,
  );
  ctx.fillStyle = RESULT_CARD_PALETTE.ink;
  ctx.fill();

  drawRoundedRect(
    ctx,
    layout.cardX,
    layout.cardY,
    layout.cardWidth,
    layout.cardHeight,
    layout.cardRadius,
  );
  ctx.fillStyle = RESULT_CARD_PALETTE.cardBg;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
  ctx.stroke();
  ctx.restore();

  const centerX = layout.width / 2;

  // Brand title
  ctx.fillStyle = RESULT_CARD_PALETTE.ink;
  ctx.font = '900 44px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Almost100', centerX, layout.brandY);

  // Game title pill
  const pillLabel = data.challengeCode
    ? `${data.gameTitle} · Mã #${data.challengeCode}`
    : data.gameTitle;
  ctx.font = 'bold 28px Arial, sans-serif';
  const pillWidth = Math.min(
    layout.maxTextWidth,
    Math.max(260, ctx.measureText(pillLabel).width + 64),
  );
  drawRoundedRect(
    ctx,
    centerX - pillWidth / 2,
    layout.badgeY - 28,
    pillWidth,
    56,
    28,
  );
  ctx.fillStyle = data.accentColor || RESULT_CARD_PALETTE.yellow;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
  ctx.stroke();

  ctx.fillStyle = RESULT_CARD_PALETTE.ink;
  const wrappedTitle = wrapCardText(
    pillLabel,
    pillWidth - 36,
    (v) => ctx.measureText(v).width,
    1,
  );
  ctx.fillText(wrappedTitle[0] ?? pillLabel, centerX, layout.badgeY);

  // Illustration
  if (data.gameId === 'perfect-circle' && data.drawingDataUrl) {
    const img = await loadImage(data.drawingDataUrl);
    if (img) {
      const box = layout.illustrationBox;
      ctx.save();
      drawRoundedRect(ctx, box.x, box.y, box.width, box.height, 36);
      ctx.clip();
      ctx.fillStyle = '#fffdf6';
      ctx.fillRect(box.x, box.y, box.width, box.height);
      const scale = Math.min(box.width / img.width, box.height / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(
        img,
        box.x + (box.width - dw) / 2,
        box.y + (box.height - dh) / 2,
        dw,
        dh,
      );
      ctx.restore();
      drawRoundedRect(ctx, box.x, box.y, box.width, box.height, 36);
      ctx.lineWidth = 5;
      ctx.strokeStyle = RESULT_CARD_PALETTE.ink;
      ctx.stroke();
    } else {
      drawDefaultIllustration(ctx, data, layout.illustrationBox);
    }
  } else {
    drawDefaultIllustration(ctx, data, layout.illustrationBox);
  }

  // Main percentage score
  ctx.fillStyle = RESULT_CARD_PALETTE.purple;
  ctx.font = '900 128px "Arial Black", Arial, sans-serif';
  ctx.fillText(data.formattedScore, centerX, layout.scoreY);

  // Measured summary line
  ctx.fillStyle = RESULT_CARD_PALETTE.ink;
  ctx.font = 'bold 34px Arial, sans-serif';
  const summaryLines = wrapCardText(
    data.measuredSummary,
    layout.maxTextWidth,
    (v) => ctx.measureText(v).width,
    1,
  );
  ctx.fillText(summaryLines[0] ?? data.measuredSummary, centerX, layout.feedbackY);

  // Short feedback line
  ctx.fillStyle = RESULT_CARD_PALETTE.mutedText;
  ctx.font = 'bold 28px Arial, sans-serif';
  const feedbackLines = wrapCardText(
    data.feedbackText,
    layout.maxTextWidth,
    (v) => ctx.measureText(v).width,
    2,
  );
  feedbackLines.forEach((line, idx) => {
    ctx.fillText(line, centerX, layout.feedbackY + 54 + idx * 38);
  });

  // Challenge CTA
  ctx.fillStyle = RESULT_CARD_PALETTE.ink;
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('Bạn có thể chính xác hơn tôi không?', centerX, layout.ctaY);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error('Failed to encode PNG result card'));
      }
    }, 'image/png');
  });

  return { blob, dataUrl };
}
