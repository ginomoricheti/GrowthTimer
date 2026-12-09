import { colorFor, LEGEND_MINUTES } from './colors';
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

const BACKGROUND = '#1a1a1a';
const MUTED = '#888888';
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

const drawSquare = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string, highlighted = false) => {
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
  ctx.roundRect(x, y, BOX, BOX, 1);
  ctx.fill();

  if (highlighted) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
};

/** Paints the whole heatmap. `highlighted` is the day under the pointer or the keyboard focus. */
export const drawHeatMap = (canvas: HTMLCanvasElement, days: DrawableDay[], highlighted: string | null) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Sharp on high-density screens.
  const dpr = window.devicePixelRatio || 1;
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  canvas.style.width = `${CANVAS_WIDTH}px`;
  canvas.style.height = `${CANVAS_HEIGHT}px`;
  ctx.scale(dpr, dpr);

  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  WEEKDAY_LABELS.forEach((label, i) => {
    drawText(ctx, label, 15, TOP_MARGIN + i * CELL + BOX / 2, {
      fontSize: 7,
      color: MUTED,
      align: 'right',
      baseline: 'middle',
    });
  });

  MONTH_LABELS.forEach((label, i) => {
    drawText(ctx, label, LEFT_MARGIN + i * MONTH_BLOCK_WIDTH + 22, 8, {
      fontSize: 10,
      color: '#ffffff',
      align: 'center',
      bold: true,
    });
  });

  for (const day of days) {
    drawSquare(ctx, day.x, day.y, colorFor(day.minutes), day.date === highlighted);
  }

  // Legend: "Less [squares] More"
  const legendY = CANVAS_HEIGHT - 14;
  const legendX = CANVAS_WIDTH / 2 - 30;
  const legendLabel = { fontSize: 8, color: MUTED, baseline: 'middle' as const };

  drawText(ctx, 'Less', legendX - 25, legendY + BOX / 2, { ...legendLabel, align: 'right' });
  LEGEND_MINUTES.forEach((minutes, i) => {
    drawSquare(ctx, legendX + i * CELL, legendY, colorFor(minutes));
  });
  drawText(ctx, 'More', legendX + LEGEND_MINUTES.length * CELL + 5, legendY + BOX / 2, {
    ...legendLabel,
    align: 'left',
  });
};
