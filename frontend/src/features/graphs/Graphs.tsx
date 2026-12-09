import { useMemo } from "react";
import { ReportGet } from "@/shared/types";
import { usePomodoros } from "@/shared/context/AppDataContext";
import { formatDuration } from "@/shared/utils/duration";
import { useIntelligenceSummary } from "@/features/intelligences/useIntelligenceSummary";
import styles from "./Graphs.module.css"
import MainChart from "./ui/MainChart/MainChart";
import SecondaryChart from "./ui/SecondaryChart/SecondaryChart";
import Panel from "./ui/Panel/Panel";
import KpiCard from "./ui/KpiCard/KpiCard";
import SkillRadar from "./ui/SkillRadar/SkillRadar";
import TrendChart from "./ui/TrendChart/TrendChart";
import { TREND_DAYS, dailySeries, periodStats, windowStart } from "./stats";

interface GraphsProps {
  data: ReportGet,
}

const RECENT_LABEL = `Last ${TREND_DAYS} days`;

export const Graphs = ({ data }: GraphsProps) => {
  const { pomodoros } = usePomodoros();
  // The window follows the calendar day, so it is computed once per render of the data.
  const now = useMemo(() => new Date(), [pomodoros]); // eslint-disable-line react-hooks/exhaustive-deps
  const since = windowStart(now);
  const intelligences = useIntelligenceSummary(since);

  const series = useMemo(() => dailySeries(pomodoros, now), [pomodoros, now]);
  const recent = useMemo(() => periodStats(pomodoros, now), [pomodoros, now]);
  const allTimeMinutes = data.byProject.reduce((sum, item) => sum + item.totalMinutes, 0);

  return (
    <div className={styles.dashboard}>
      <div className={styles.kpis}>
        <KpiCard label="Total time" value={formatDuration(allTimeMinutes)} hint="All projects" />
        <KpiCard label={RECENT_LABEL} value={formatDuration(recent.minutes)} hint={`${recent.activeDays} active days`} />
        <KpiCard label="Sessions" value={String(recent.sessions)} hint={RECENT_LABEL.toLowerCase()} />
        <KpiCard label="Per active day" value={formatDuration(recent.minutesPerActiveDay)} hint={RECENT_LABEL.toLowerCase()} />
      </div>

      <div className={styles.grid}>
        <Panel title="Intelligences" subtitle="How you split your time (Gardner)" className={styles.radar}>
          <SkillRadar total={intelligences.total} recent={intelligences.recent} recentLabel={RECENT_LABEL} />
        </Panel>
        <Panel title="Daily time" subtitle={RECENT_LABEL} className={styles.trend}>
          <TrendChart data={series} />
        </Panel>
        <Panel title="By category" className={styles.third}>
          <SecondaryChart data={data.byCategory} chartKey="byCat" />
        </Panel>
        <Panel title="By project" className={styles.third}>
          <MainChart data={data.byProject} />
        </Panel>
        <Panel title="By task" className={styles.third}>
          <SecondaryChart data={data.byTask} chartKey="byTask" />
        </Panel>
      </div>
    </div>
  )
}
