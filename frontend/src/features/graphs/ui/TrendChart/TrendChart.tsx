import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  type ScriptableContext,
} from 'chart.js';
import { chartPalette, useResolvedTheme } from '@/shared/theme/theme';
import { formatDuration } from '@/shared/utils/duration';
import styles from './TrendChart.module.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

type TrendChartProps = {
  labels: string[];
  minutes: number[];
  /** The previous period lined up bucket by bucket (null where it has no bucket); omit when not comparing. */
  previous?: (number | null)[];
  /** Names the two lines in the legend and tooltip when comparing. */
  currentLabel?: string;
  previousLabel?: string;
};

/** A smooth line of minutes per bucket (day, week or month), filled with a gradient that fades out. */
const TrendChart = ({ labels, minutes, previous, currentLabel = 'Time', previousLabel = 'Previous' }: TrendChartProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (minutes.every((value) => value === 0) && !previous?.some((value) => value)) {
    return <p className={styles.empty}>No sessions in this period yet.</p>;
  }

  const chartData = {
    labels,
    datasets: [
      {
        label: currentLabel,
        data: minutes,
        borderColor: palette.accent,
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: palette.accent,
        fill: true,
        backgroundColor: (context: ScriptableContext<'line'>) => {
          const { ctx, chartArea } = context.chart;
          if (!chartArea) return 'transparent';
          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, `${palette.accent}55`);
          gradient.addColorStop(1, `${palette.accent}00`);
          return gradient;
        },
      },
      ...(previous
        ? [
            {
              label: previousLabel,
              data: previous,
              borderColor: palette.muted,
              borderWidth: 2,
              borderDash: [5, 4],
              tension: 0.3,
              pointRadius: 0,
              pointHoverRadius: 4,
              pointHoverBackgroundColor: palette.muted,
              fill: false,
              spanGaps: false,
            },
          ]
        : []),
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: previous
        ? { position: 'bottom' as const, labels: { color: palette.text, usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 12 } }
        : { display: false },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        displayColors: Boolean(previous),
        callbacks: {
          label: (item: { dataset: { label?: string }; parsed: { y: number | null } }) =>
            `${previous ? `${item.dataset.label}: ` : ''}${formatDuration(Math.round(item.parsed.y ?? 0))}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: palette.muted, maxTicksLimit: 8, maxRotation: 0 } },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: palette.grid },
        ticks: { color: palette.muted, maxTicksLimit: 5, callback: (value: string | number) => formatDuration(Math.round(Number(value))) },
      },
    },
  };

  return (
    <div className={styles.box}>
      <Line data={chartData} options={options} />
    </div>
  );
};

export default TrendChart;
