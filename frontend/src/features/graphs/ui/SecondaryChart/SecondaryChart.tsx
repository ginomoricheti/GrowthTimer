import { CategorySummaryItemGet, TaskSummaryItemGet } from "@/shared/types";
import { Doughnut } from "react-chartjs-2";
import styles from "./SecondaryChart.module.css";
import { chartPalette, useResolvedTheme } from "@/shared/theme/theme";
import { percentOf } from "../../activity";

import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  type Plugin,
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

interface SecondaryChartProps {
  data: CategorySummaryItemGet[] | TaskSummaryItemGet[];
  chartKey: string;
}

const isCategoryData = (
  data: CategorySummaryItemGet[] | TaskSummaryItemGet[]
): data is CategorySummaryItemGet[] => {
  return data.length > 0 && "categoryName" in data[0];
};

/** Draws the share of the biggest slice, and its name, in the hole of the doughnut. */
const centerLabel = (percent: number, name: string, text: string, muted: string): Plugin<'doughnut'> => ({
  id: 'centerLabel',
  afterDraw: (chart) => {
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const x = (chartArea.left + chartArea.right) / 2;
    const y = (chartArea.top + chartArea.bottom) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = text;
    ctx.font = '600 26px Montserrat Variable, sans-serif';
    ctx.fillText(`${percent}%`, x, y - 8);
    ctx.fillStyle = muted;
    ctx.font = '12px Montserrat Variable, sans-serif';
    ctx.fillText(name.length > 16 ? `${name.slice(0, 15)}…` : name, x, y + 16);
    ctx.restore();
  },
});

/** Hours per slice as a thin ring, with the biggest share in the middle. */
const SecondaryChart = ({ data, chartKey }: SecondaryChartProps) => {
  const palette = chartPalette(useResolvedTheme());

  if (!Array.isArray(data) || data.length === 0) {
    return <p className={styles.empty}>No data available</p>;
  }

  const labels = isCategoryData(data)
    ? data.map(item => item.categoryName)
    : data.map(item => item.taskName);

  const minutes = data.map(item => item.totalMinutes);
  const total = minutes.reduce((sum, value) => sum + value, 0);
  const biggest = minutes.indexOf(Math.max(...minutes));

  const chartData = {
    labels,
    datasets: [
      {
        label: "Total hours",
        data: minutes.map(value => Math.round((value / 60) * 100) / 100),
        // Each slice keeps its own colour; the ones without one take the palette in turn.
        backgroundColor: data.map((item, index) => item.color ?? palette.categorical[index % palette.categorical.length]),
        borderWidth: 3,
        borderColor: palette.surface,
        borderRadius: 6,
        hoverOffset: 4,
      }
    ]
  };

  const options = {
    cutout: '72%',
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: palette.text,
          usePointStyle: true,
          boxWidth: 8,
          boxHeight: 8,
          padding: 12,
          font: { size: 12 },
        },
      },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        callbacks: { label: (item: { parsed: number }) => `${item.parsed} h` },
      },
    },
  };

  return (
    <div className={styles.box}>
      <Doughnut
        key={chartKey}
        data={chartData}
        options={options}
        plugins={[centerLabel(percentOf(minutes[biggest], total), labels[biggest], palette.text, palette.muted)]}
      />
    </div>
  );
};

export default SecondaryChart;
