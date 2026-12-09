import { ProjectSummaryItemGet } from "@/shared/types";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import styles from "./MainChart.module.css";
import { chartPalette, useResolvedTheme } from "@/shared/theme/theme";

interface MainChartProps {
  data: ProjectSummaryItemGet[];
}

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

/** For projects created without a colour. */
const FALLBACK_COLOR = "#9CA3AF";
/** Vertical room per project, so many projects stay legible instead of squeezing. */
const ROW_HEIGHT = 34;

/** Hours per project as thin horizontal bars, each in its project's colour. */
const MainChart = ({ data = [] }: MainChartProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (!Array.isArray(data) || data.length === 0) {
    return <p className={styles.empty}>No data available</p>;
  }

  const chartData = {
    labels: data.map(item => item.projectName),
    datasets: [
      {
        label: "Total hours",
        data: data.map(item => Math.round((item.totalMinutes / 60) * 100) / 100),
        backgroundColor: data.map(item => item.color ?? FALLBACK_COLOR),
        barThickness: 10,
        borderRadius: 6,
        borderSkipped: false as const,
      }
    ]
  };

  const options = {
    indexAxis: "y" as const,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        displayColors: false,
        callbacks: { label: (item: { parsed: { x: number | null } }) => `${item.parsed.x ?? 0} h` },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: palette.grid },
        ticks: { color: palette.muted, maxTicksLimit: 5 },
      },
      y: {
        border: { display: false },
        grid: { display: false },
        ticks: { color: palette.text },
      },
    },
  };

  return (
    <div className={styles.box} style={{ height: Math.max(160, data.length * ROW_HEIGHT + 40) }}>
      <Bar key={data.length} data={chartData} options={options} />
    </div>
  );
};

export default MainChart;
