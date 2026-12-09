import { ProjectSummaryItemGet } from "@/shared/types";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from "chart.js";
import { Bar } from "react-chartjs-2";
import styles from "./MainChart.module.css";
import { chartPalette, useResolvedTheme } from "@/shared/theme/theme";

interface MainChartProps {
  data: ProjectSummaryItemGet[];
}

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

/** For projects created without a colour. */
const FALLBACK_COLOR = "#9CA3AF";

const MainChart = ({ data = [] }: MainChartProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (!Array.isArray(data) || data.length === 0) {
    return <div>No data available</div>;
  }
  
  const chartData = {
    labels: data.map(item => item.projectName),
    datasets: [
      {
        label: "Total hours",
        data: data.map(item => Math.round((item.totalMinutes / 60) * 100) / 100),
        backgroundColor: data.map(item => item.color ?? FALLBACK_COLOR)
      }
    ]
  };
  
  const options = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        display: false,
        labels: {
          color: palette.text,
          font: {
            size: 14,
          },
          boxWidth: 20,
          padding: 15,
        }
      },
      tooltip: {
        enabled: true,
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
      }
    },
    scales: {
      x: {
        ticks: {
          color: palette.muted,
          font: {
            size: 12,
          }
        },
        grid: {
          color: palette.grid,
        }
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: palette.muted,
          font: {
            size: 12,
          }
        },
        grid: {
          color: palette.grid,
        }
      }
    }
  };

  return (
    <div className={styles.mainChartBox} style={{ height: 400, padding: 20 }}>
      <Bar key={data.length} data={chartData} options={options} />
    </div>
  );
};

export default MainChart;
