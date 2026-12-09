import { useMemo, useState } from "react";
import { ReportGet } from "@/shared/types";
import { usePomodoros, useProjects } from "@/shared/context/AppDataContext";
import { formatDuration } from "@/shared/utils/duration";
import { useIntelligenceSummary } from "@/features/intelligences/useIntelligenceSummary";
import { projectLayers } from "@/features/intelligences/radar";
import Segmented from "@/shared/ui/Segmented";
import styles from "./Graphs.module.css"
import MainChart from "./ui/MainChart/MainChart";
import SecondaryChart from "./ui/SecondaryChart/SecondaryChart";
import Panel from "./ui/Panel/Panel";
import KpiCard from "./ui/KpiCard/KpiCard";
import SkillRadar from "./ui/SkillRadar/SkillRadar";
import TrendChart from "./ui/TrendChart/TrendChart";
import WeeklyChart from "./ui/WeeklyChart/WeeklyChart";
import GoalProgress from "./ui/GoalProgress/GoalProgress";
import { TREND_DAYS, WEEKS, dailySeries, periodStats, weeklySeries, windowStart } from "./stats";

interface GraphsProps {
  data: ReportGet,
}

type RadarPeriod = 'all' | 'recent';

const RECENT_LABEL = `Last ${TREND_DAYS} days`;

export const Graphs = ({ data }: GraphsProps) => {
  const { pomodoros } = usePomodoros();
  const { projects } = useProjects();
  // The window follows the calendar day, so it is computed once per render of the data.
  const now = useMemo(() => new Date(), [pomodoros]); // eslint-disable-line react-hooks/exhaustive-deps
  const since = windowStart(now);
  const [period, setPeriod] = useState<RadarPeriod>('all');
  const intelligences = useIntelligenceSummary(period === 'recent' ? since : null);
  const radarProjects = useMemo(
    () => projectLayers(intelligences.total, intelligences.byProject, projects),
    [intelligences.total, intelligences.byProject, projects]
  );

  const series = useMemo(() => dailySeries(pomodoros, now), [pomodoros, now]);
  const weekly = useMemo(() => weeklySeries(pomodoros, now), [pomodoros, now]);
  const projectColors = useMemo(() => new Map(projects.map((project) => [project.id, project.color])), [projects]);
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
        <Panel
          title="Intelligences"
          subtitle="Every project, inside the total (Gardner)"
          className={styles.radar}
          actions={
            <Segmented
              label="Period"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'all', label: 'All time' },
                { value: 'recent', label: '30 days' },
              ]}
            />
          }
        >
          <SkillRadar total={intelligences.total} projects={radarProjects} />
        </Panel>
        <Panel title="Daily time" subtitle={RECENT_LABEL} className={styles.trend}>
          <TrendChart data={series} />
        </Panel>
        <Panel title="Weekly time" subtitle={`Last ${WEEKS} weeks, by project`} className={styles.trend}>
          <WeeklyChart data={weekly} colors={projectColors} />
        </Panel>
        <Panel title="Goals in progress" subtitle="Closest to done first" className={styles.radar}>
          <GoalProgress projects={projects} />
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
