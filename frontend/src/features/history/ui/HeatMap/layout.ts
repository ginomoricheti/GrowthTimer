/**
 * Geometry of the heatmap canvas: a block of 7 week-columns per month, one row
 * per weekday (Sunday on top), with a margin for the labels.
 */

export const BOX = 8;
export const GAP = 1;
export const CELL = BOX + GAP;

const WEEKS_PER_MONTH_BLOCK = 7;
const MONTHS = 12;
const WEEKDAYS = 7;

export const LEFT_MARGIN = 25;
export const TOP_MARGIN = 20;
const RIGHT_MARGIN = 15;
const BOTTOM_MARGIN = 40; // room for the legend

export const CANVAS_WIDTH = MONTHS * WEEKS_PER_MONTH_BLOCK * CELL + RIGHT_MARGIN;
export const CANVAS_HEIGHT = WEEKDAYS * CELL + BOTTOM_MARGIN;

/** Width of one month's block of columns. */
export const MONTH_BLOCK_WIDTH = WEEKS_PER_MONTH_BLOCK * CELL;

export interface Point {
  x: number;
  y: number;
}

/** Top-left corner of a day's cell. */
export const cellPosition = (day: Date): Point => {
  const month = day.getMonth();
  const weekdayOfFirst = new Date(day.getFullYear(), month, 1).getDay();
  const weekInMonth = Math.floor((day.getDate() + weekdayOfFirst - 1) / WEEKDAYS);

  return {
    x: LEFT_MARGIN + month * MONTH_BLOCK_WIDTH + weekInMonth * CELL,
    y: TOP_MARGIN + day.getDay() * CELL,
  };
};

/**
 * The cell under a point (canvas coordinates), if any. Each cell owns its whole
 * pitch (box plus the gap after it), so moving across a gap never drops the highlight.
 */
export const findCellAt = <T extends Point>(cells: T[], x: number, y: number): T | undefined =>
  cells.find((cell) => x >= cell.x && x < cell.x + CELL && y >= cell.y && y < cell.y + CELL);
