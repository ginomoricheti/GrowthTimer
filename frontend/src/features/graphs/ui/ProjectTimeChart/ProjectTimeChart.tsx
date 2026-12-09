import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { chartPalette, useResolvedTheme } from '@/shared/theme/theme';
import { formatDuration } from '@/shared/utils/duration';
import styles from './ProjectTimeChart.module.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

type ProjectTimeChartProps = {
  /** One label per bucket (day, week or month). */
  labels: string[];
  /** Minutes per bucket for each project that had work in the period, biggest first. */
  projects: { id: number; name: string; minutes: number[] }[];
  /** Colour of each project by id; the ones without one take a neutral grey. */
  colors: Map<number, string | null | undefined>;
};

const FALLBACK_COLOR = '#9CA3AF';

/** Time per bucket, stacked by project. */
const ProjectTimeChart = ({ labels, projects, colors }: ProjectTimeChartProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (projects.length === 0) {
    return <p className={styles.empty}>No sessions in this period yet.</p>;
  }

  const chartData = {
    labels,
    datasets: projects.map((project) => ({
      label: project.name,
      data: project.minutes,
      backgroundColor: colors.get(project.id) ?? FALLBACK_COLOR,
      borderRadius: 4,
      borderSkipped: false as const,
      maxBarThickness: 26,
    })),
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' as const, labels: { color: palette.text, usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 12 } },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        callbacks: {
          label: (item: { dataset: { label?: string }; parsed: { y: number | null } }) =>
            `${item.dataset.label}: ${formatDuration(Math.round(item.parsed.y ?? 0))}`,
        },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false }, border: { display: false }, ticks: { color: palette.muted } },
      y: {
        stacked: true,
        beginAtZero: true,
        border: { display: false },
        grid: { color: palette.grid },
        ticks: { color: palette.muted, maxTicksLimit: 5, callback: (value: string | number) => formatDuration(Math.round(Number(value))) },
      },
    },
  };

  return (
    <div className={styles.box}>
      <Bar data={chartData} options={options} />
    </div>
  );
};

export default ProjectTimeChart;
