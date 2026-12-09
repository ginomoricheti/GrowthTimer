import { Radar } from 'react-chartjs-2';
import { Chart as ChartJS, RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend } from 'chart.js';
import { chartPalette, useResolvedTheme } from '@/shared/theme/theme';
import { formatDuration } from '@/shared/utils/duration';
import type { IntelligenceSummaryItem } from '@/shared/types';
import { withAlpha, type RadarProject } from '@/features/intelligences/radar';
import styles from './SkillRadar.module.css';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

type SkillRadarProps = {
  /** The period's minutes per intelligence, one entry per axis (always the same eight). */
  total: IntelligenceSummaryItem[];
  /** One polygon per project, in the colour it was created with. */
  projects: RadarProject[];
  /** The previous period's total, drawn as a muted dashed polygon to compare with; omit when not comparing. */
  previous?: IntelligenceSummaryItem[];
  previousLabel?: string;
};

/**
 * One axis per intelligence. The outer polygon is everything you worked on;
 * each project is drawn inside it in its own colour, so you can see which
 * project feeds which intelligence. Everything shares one scale.
 */
const SkillRadar = ({ total, projects, previous, previousLabel = 'Previous period' }: SkillRadarProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (total.every((item) => item.minutes === 0)) {
    return <p className={styles.empty}>Log a session and your intelligences start to fill in.</p>;
  }

  const chartData = {
    labels: total.map((item) => item.name),
    datasets: [
      {
        label: 'All projects',
        data: total.map((item) => item.minutes),
        borderColor: palette.text,
        backgroundColor: withAlpha(palette.text, '12'),
        borderWidth: 2,
        borderDash: [5, 4],
        pointRadius: 2,
        pointBackgroundColor: palette.text,
      },
      ...(previous
        ? [
            {
              label: previousLabel,
              // Aligned by intelligence id, in case the order ever differs.
              data: total.map((item) => previous.find((other) => other.id === item.id)?.minutes ?? 0),
              borderColor: palette.muted,
              backgroundColor: 'transparent',
              borderWidth: 2,
              borderDash: [2, 3],
              pointRadius: 0,
            },
          ]
        : []),
      ...projects.map((project) => ({
        label: project.name,
        data: project.minutes,
        borderColor: project.color,
        backgroundColor: withAlpha(project.color, '40'),
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: project.color,
      })),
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
