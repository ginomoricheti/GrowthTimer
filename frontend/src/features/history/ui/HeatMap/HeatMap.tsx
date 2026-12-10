import './HeatMap.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PomodoroRecordGet } from '@/shared/types';
import { safeParseDate, toLocalDateStr } from '@/shared/utils/date';
import { summarizeYear } from './aggregate';
import { drawHeatMap } from './canvas';
import DayDetails from './DayDetails';
import { formatDay, formatDuration } from './format';
import { CANVAS_HEIGHT, CANVAS_WIDTH, cellPosition, findCellAt } from './layout';
import { moveFocus } from './navigation';
import { Skeleton } from '@/shared/ui/Skeleton';
import { useResolvedTheme } from '@/shared/theme/theme';

interface HeatMapProps {
  data: PomodoroRecordGet[];
  /** The sessions are still being loaded: the grid would be empty for a wrong reason. */
  loading?: boolean;
}

/** The box stays up this long after the pointer leaves, so crossing a gap doesn't flicker it. */
const HIDE_DELAY_MS = 100;

const BOX_PADDING = { x: 15, border: 2 };

const BOX_STYLE = {
  width: CANVAS_WIDTH + BOX_PADDING.x + BOX_PADDING.border,
  background: 'var(--surface)',
  borderRadius: '12px',
  padding: '10px 10px 0 5px',
  border: '1px solid var(--border)',
  boxShadow: 'var(--shadow-2)',
} as const;

/**
 * A yearly activity heatmap. It appears when the pointer reaches the bottom of
 * the screen or when it receives keyboard focus; arrow keys move between days
 * and Enter opens a day's details.
 */
const HeatMap = ({ data, loading = false }: HeatMapProps) => {
  const year = new Date().getFullYear();
  const theme = useResolvedTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [isVisible, setIsVisible] = useState(false);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [focusedDate, setFocusedDate] = useState<string | null>(null);
  const [hasFocus, setHasFocus] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const days = useMemo(
    () => summarizeYear(data, year).map((day) => ({ ...day, ...cellPosition(safeParseDate(day.date)) })),
    [data, year]
  );

  const highlighted = hoveredDate ?? (hasFocus ? focusedDate : null);
  const focusedDay = hasFocus ? days.find((day) => day.date === focusedDate) : undefined;
  const selectedDay = days.find((day) => day.date === selectedDate) ?? null;

  useEffect(() => {
    if (isVisible && canvasRef.current) drawHeatMap(canvasRef.current, days, highlighted, theme);
  }, [isVisible, days, highlighted, theme]);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const show = () => {
    clearTimeout(hideTimer.current);
    setIsVisible(true);
  };
  const hide = () => {
    hideTimer.current = setTimeout(() => setIsVisible(false), HIDE_DELAY_MS);
  };

  const dayAt = (event: React.MouseEvent<HTMLCanvasElement>) => {
    // The canvas shrinks with a narrow window, so map the pointer back to canvas units.
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = rect.width ? CANVAS_WIDTH / rect.width : 1;
    const scaleY = rect.height ? CANVAS_HEIGHT / rect.height : 1;
    return findCellAt(days, (event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
  };

  const handleFocus = () => {
    show();
    setHasFocus(true);
    setFocusedDate((current) => current ?? toLocalDateStr(new Date()));
  };

  const handleBlur = () => {
    setHasFocus(false);
    hide();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!focusedDate) return;

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedDate(focusedDate);
      return;
    }

    const next = moveFocus(focusedDate, event.key, year);
    if (next) {
      event.preventDefault();
      setFocusedDate(next);
    }
  };

  return (
    <>
      <div className="hoverHistoryZone" onMouseEnter={show} onMouseLeave={hide} />

      <div
        id="orderHeatMapBox"
        className={isVisible ? 'visible' : ''}
        onMouseEnter={show}
        onMouseLeave={() => {
          setHoveredDate(null);
          hide();
        }}
        style={BOX_STYLE}
      >
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label={`Activity heatmap for ${year}. Use the arrow keys to move between days and Enter to see a day's details.`}
          onMouseMove={(event) => setHoveredDate(dayAt(event)?.date ?? null)}
          onMouseLeave={() => setHoveredDate(null)}
          onClick={(event) => {
            const day = dayAt(event);
            if (day) setSelectedDate(day.date);
          }}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          style={{ display: 'block', width: '100%', height: 'auto', borderRadius: '8px', cursor: hoveredDate ? 'pointer' : 'default' }}
        />
        {loading && (
          <div style={{ position: 'absolute', inset: '10px 10px 0 5px' }} role="status" aria-busy="true">
            <span className="sr-only">Loading your sessions</span>
            <Skeleton height="100%" radius={8} />
          </div>
        )}
      </div>

      {/* Read out by screen readers whenever the focused day changes. */}
      <p className="sr-only" role="status">
        {focusedDay
          ? `${formatDay(focusedDay.date)}: ${focusedDay.minutes > 0 ? formatDuration(focusedDay.minutes) : 'no activity'}`
          : ''}
      </p>

      <DayDetails day={selectedDay} onClose={() => setSelectedDate(null)} />
    </>
  );
};

export default HeatMap;
