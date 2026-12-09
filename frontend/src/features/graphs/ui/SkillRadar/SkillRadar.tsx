import { Radar } from 'react-chartjs-2';
import { Chart as ChartJS, RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend } from 'chart.js';
import { chartPalette, useResolvedTheme } from '@/shared/theme/theme';
import { formatDuration } from '@/shared/utils/duration';
import type { IntelligenceSummaryItem } from '@/shared/types';
import styles from './SkillRadar.module.css';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

type SkillRadarProps = {
  /** All time, one entry per intelligence (always the same eight). */
  total: IntelligenceSummaryItem[];
  /** Same axes, only the recent period. */
  recent: IntelligenceSummaryItem[];
  recentLabel: string;
};

/**
 * One axis per intelligence; the polygon grows with the time worked on the
 * projects that use it. Both layers share one scale, so the recent polygon
 * always sits inside the all-time one.
 */
const SkillRadar = ({ total, recent, recentLabel }: SkillRadarProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (total.every((item) => item.minutes === 0)) {
    return <p className={styles.empty}>Log a session and your intelligences start to fill in.</p>;
  }

  const recentById = new Map(recent.map((item) => [item.id, item.minutes]));
  const layer = (label: string, values: number[], color: string, alpha: string) => ({
    label,
    data: values,
    borderColor: color,
    backgroundColor: `${color}${alpha}`,
    borderWidth: 2,
    pointRadius: 3,
    pointBackgroundColor: color,
  });

  const chartData = {
    labels: total.map((item) => item.name),
    datasets: [
      layer('All time', total.map((item) => item.minutes), palette.accent, '26'),
      layer(recentLabel, total.map((item) => recentById.get(item.id) ?? 0), palette.categorical[1], '33'),
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' as const, labels: { color: palette.text, usePointStyle: true, boxWidth: 8,
          boxHeight: 8, padding: 14 } },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        callbacks: {
          label: (item: { dataset: { label?: string }; parsed: { r: number } }) =>
            `${item.dataset.label}: ${formatDuration(Math.round(item.parsed.r))}`,
        },
      },
    },
    scales: {
      r: {
        beginAtZero: true,
        ticks: { display: false, maxTicksLimit: 4 },
        grid: { color: palette.grid },
        angleLines: { color: palette.grid },
        pointLabels: { color: palette.muted, font: { size: 11 } },
      },
    },
  };

  return (
    <div className={styles.box}>
      <Radar data={chartData} options={options} />
      {/* The canvas is not readable by a screen reader: the same numbers as text. */}
      <ul className="sr-only">
        {total.map((item) => (
          <li key={item.id}>
            {item.name}: {formatDuration(Math.round(item.minutes))}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SkillRadar;
