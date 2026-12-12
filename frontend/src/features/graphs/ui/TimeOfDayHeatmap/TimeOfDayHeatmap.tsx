import type { TimeOfDayCell } from '@/shared/types';
import { formatDuration } from '@/shared/utils/duration';
import { HOURS, hourLabel, intensity, minutesGrid, WEEKDAYS } from '../../timeOfDay';
import styles from './TimeOfDayHeatmap.module.css';

/** Hours that get a label on the axis; the rest would not fit. */
const LABELLED_HOURS = new Set([0, 3, 6, 9, 12, 15, 18, 21]);

/**
 * When the work happens: minutes by weekday and hour of the day, counted in the hour each
 * session started. It says when you work, nothing about how well.
 */
const TimeOfDayHeatmap = ({ cells }: { cells: TimeOfDayCell[] }) => {
  const grid = minutesGrid(cells);
  const busiest = Math.max(...grid.flat());

  if (busiest === 0) {
    return <p className={styles.empty}>No sessions in this period.</p>;
  }

  return (
    <table className={styles.heatmap}>
      <caption className={styles.caption}>Minutes worked by weekday and hour of the day</caption>
      <thead>
        <tr>
          <td />
          {HOURS.map((hour) => (
            <th key={hour} scope="col" className={styles.hour} aria-label={hourLabel(hour)}>
              {LABELLED_HOURS.has(hour) ? hour : ''}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {WEEKDAYS.map((weekday, row) => (
          <tr key={weekday}>
            <th scope="row" className={styles.weekday}>{weekday.slice(0, 3)}</th>
            {HOURS.map((hour) => {
              const minutes = grid[row][hour];
              const label = `${weekday} ${hourLabel(hour)}: ${minutes === 0 ? 'no work' : formatDuration(minutes)}`;
              return (
                <td
                  key={hour}
                  className={styles.cell}
                  style={{ '--level': intensity(minutes, busiest) } as React.CSSProperties}
                  title={label}
                  aria-label={label}
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default TimeOfDayHeatmap;
