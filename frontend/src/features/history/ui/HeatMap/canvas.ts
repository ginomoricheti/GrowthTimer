import { colorFor, paletteFor } from './colors';
import {
  BOX,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CELL,
  LEFT_MARGIN,
  MONTH_BLOCK_WIDTH,
  TOP_MARGIN,
  type Point,
} from './layout';

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

import type { ResolvedTheme } from '@/shared/theme/theme';
import { chartPalette } from '@/shared/theme/theme';
const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";

export interface DrawableDay extends Point {
  date: string;
  minutes: number;
}

interface TextOptions {
  fontSize?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  bold?: boolean;
}

const drawText = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, options: TextOptions = {}) => {
  const { fontSize = 10, color = '#8b949e', align = 'left', baseline = 'top', bold = false } = options;

  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${fontSize}px ${FONT_FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
};

const drawSquare = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  outline: string,
  highlighted = false
) => {
  if (highlighted) {
    ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  } else {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  // roundRect is missing on older WebViews; a square corner is better than a blank heatmap.
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, BOX, BOX, 1);
  else ctx.rect(x, y, BOX, BOX);
  ctx.fill();

  if (highlighted) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
};

/** Paints the whole heatmap. `highlighted` is the day under the pointer or the keyboard focus. */
export const drawHeatMap = (
  canvas: HTMLCanvasElement,
  days: DrawableDay[],
  highlighted: string | null,
  theme: ResolvedTheme = 'dark'
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const palette = chartPalette(theme);
  const outline = theme === 'dark' ? 'rgba(255, 255, 255, 0.6)' : 'rgba(20, 30, 50, 0.7)';

  // Sharp on high-density screens.
  const dpr = window.devicePixelRatio || 1;
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  ctx.scale(dpr, dpr);

  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  WEEKDAY_LABELS.forEach((label, i) => {
    drawText(ctx, label, 15, TOP_MARGIN + i * CELL + BOX / 2, {
      fontSize: 7,
      color: palette.muted,
      align: 'right',
      baseline: 'middle',
    });
  });

  MONTH_LABELS.forEach((label, i) => {
    drawText(ctx, label, LEFT_MARGIN + i * MONTH_BLOCK_WIDTH + 22, 8, {
      fontSize: 10,
      color: palette.text,
      align: 'center',
      bold: true,
    });
  });

  for (const day of days) {
    drawSquare(ctx, day.x, day.y, colorFor(day.minutes, theme), outline, day.date === highlighted);
  }

  // Legend: "Less [squares] More"
  const legendY = CANVAS_HEIGHT - 14;
  const legendX = CANVAS_WIDTH / 2 - 30;
  const legendLabel = { fontSize: 8, color: palette.muted, baseline: 'middle' as const };

  drawText(ctx, 'Less', legendX - 25, legendY + BOX / 2, { ...legendLabel, align: 'right' });
  const legend = paletteFor(theme);
  legend.forEach((color, i) => {
    drawSquare(ctx, legendX + i * CELL, legendY, color, outline);
  });
  drawText(ctx, 'More', legendX + legend.length * CELL + 5, legendY + BOX / 2, {
    ...legendLabel,
    align: 'left',
  });
};
