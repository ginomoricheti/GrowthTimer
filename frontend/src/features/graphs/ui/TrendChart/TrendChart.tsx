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
import type { DayPoint } from '../../stats';
import styles from './TrendChart.module.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

type TrendChartProps = { data: DayPoint[] };

/** "2026-12-09" -> "9/12" */
const shortDay = (date: string): string => {
  const [, month, day] = date.split('-');
  return `${Number(day)}/${Number(month)}`;
};

/** A smooth line of minutes per day, filled with a gradient that fades out. */
const TrendChart = ({ data }: TrendChartProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (data.every((point) => point.minutes === 0)) {
    return <p className={styles.empty}>No sessions in this period yet.</p>;
  }

  const chartData = {
    labels: data.map((point) => shortDay(point.date)),
    datasets: [
      {
        label: 'Time',
        data: data.map((point) => point.minutes),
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
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        displayColors: false,
        callbacks: { label: (item: { parsed: { y: number | null } }) => formatDuration(Math.round(item.parsed.y ?? 0)) },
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
