import { useMemo, useState } from "react";
import { ReportGet } from "@/shared/types";
import { usePomodoros, useProjects } from "@/shared/context/AppDataContext";
import { formatDuration } from "@/shared/utils/duration";
import { projectLayers } from "@/features/intelligences/radar";
import styles from "./Graphs.module.css"
import MainChart from "./ui/MainChart/MainChart";
import SecondaryChart from "./ui/SecondaryChart/SecondaryChart";
import Panel from "./ui/Panel/Panel";
import KpiCard from "./ui/KpiCard/KpiCard";
import SkillRadar from "./ui/SkillRadar/SkillRadar";
import TrendChart from "./ui/TrendChart/TrendChart";
import ProjectTimeChart from "./ui/ProjectTimeChart/ProjectTimeChart";
import GoalProgress from "./ui/GoalProgress/GoalProgress";
import EstimateAccuracy from "./ui/EstimateAccuracy/EstimateAccuracy";
import GoalOutcomes from "./ui/GoalOutcomes/GoalOutcomes";
import TimeOfDayHeatmap from "./ui/TimeOfDayHeatmap/TimeOfDayHeatmap";
import FocusReport from "./ui/FocusReport/FocusReport";
import PeriodFilter from "./ui/PeriodFilter/PeriodFilter";
import { activityTotals, alignTo, bucketKindFor, bucketMinutes, bucketMinutesByProject, changePercent, makeBuckets, periodBounds } from "./activity";
import { defaultChoice, resolvePeriod, type PeriodChoice } from "./period";
import { useDashboard } from "./useDashboard";

interface GraphsProps {
  /** The all-time report, shown until the period's own numbers arrive. */
  data: ReportGet,
}

/** How many years the quarter picker reaches back. */
const YEARS_BACK = 6;

const BUCKET_NAME = { day: 'Daily', week: 'Weekly', month: 'Monthly' } as const;

export const Graphs = ({ data }: GraphsProps) => {
  const { pomodoros } = usePomodoros();
  const { projects } = useProjects();
  // The period follows the calendar day, so it is computed once per render of the data.
  const now = useMemo(() => new Date(), [pomodoros]); // eslint-disable-line react-hooks/exhaustive-deps
  const [choice, setChoice] = useState<PeriodChoice>(() => defaultChoice(new Date()));
  const [compare, setCompare] = useState(true);

  const period = useMemo(() => resolvePeriod(choice, now), [choice, now]);
  const previousRange = compare ? period.previous : null;
  // Ranges are memoised on their dates: a new object each render would reload forever.
  const range = useMemo(() => period.range, [period.range.from, period.range.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const before = useMemo(() => previousRange, [previousRange?.from, previousRange?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const { current, previous } = useDashboard(range, before);

  const years = useMemo(() => Array.from({ length: YEARS_BACK }, (_, i) => now.getFullYear() - i), [now]);
  const projectColors = useMemo(() => new Map(projects.map((project) => [project.id, project.color])), [projects]);
  const radarProjects = useMemo(
    () => projectLayers(current?.intelligences ?? [], current?.byProject ?? [], projects),
    [current, projects]
  );

  const activity = current?.activity;
  const previousActivity = previous?.activity;
  const totals = useMemo(() => activityTotals(activity ?? []), [activity]);
  const previousTotals = useMemo(() => (previousActivity ? activityTotals(previousActivity) : null), [previousActivity]);

  const series = useMemo(() => {
    const rows = activity ?? [];
    const bounds = periodBounds(range, rows, now);
    const buckets = makeBuckets(bounds.from, bounds.to, bucketKindFor(bounds.from, bounds.to));
    const byProject = bucketMinutesByProject(rows, buckets).map((entry) => ({
      ...entry,
      name: projects.find((project) => project.id === entry.id)?.name ?? `Project ${entry.id}`,
    }));
    let aligned: (number | null)[] | undefined;
    if (previousActivity && previousRange) {
      // The previous period is bucketed on its own calendar, then lined up under this one.
      const own = periodBounds(previousRange, previousActivity, now);
      aligned = alignTo(buckets.keys.length, bucketMinutes(previousActivity, makeBuckets(own.from, own.to, buckets.kind)));
    }
    return { buckets, minutes: bucketMinutes(rows, buckets), byProject, before: aligned };
  }, [activity, previousActivity, range, previousRange, now, projects]);

  const comparing = previousTotals !== null && period.previousLabel !== null;
  const change = (now: number, was: number | undefined) =>
    comparing && was !== undefined ? { percent: changePercent(now, was), versus: period.previousLabel! } : undefined;

  const report = current?.report ?? data;

  return (
    <div className={styles.dashboard}>
      <PeriodFilter
        choice={choice}
        onChange={setChoice}
        compare={compare}
        onCompareChange={setCompare}
        label={period.label}
        previousLabel={comparing ? period.previousLabel : null}
        now={now}
        years={years}
      />

      <div className={styles.kpis}>
        <KpiCard label="Time" value={formatDuration(totals.minutes)} hint={period.label} change={change(totals.minutes, previousTotals?.minutes)} />
        <KpiCard label="Sessions" value={String(totals.sessions)} hint={period.label} change={change(totals.sessions, previousTotals?.sessions)} />
        <KpiCard label="Active days" value={String(totals.activeDays)} hint={period.label} change={change(totals.activeDays, previousTotals?.activeDays)} />
        <KpiCard
          label="Per active day"
          value={formatDuration(totals.minutesPerActiveDay)}
          hint={period.label}
          change={change(totals.minutesPerActiveDay, previousTotals?.minutesPerActiveDay)}
        />
      </div>

      <div className={styles.grid}>
        <Panel title="Intelligences" subtitle="Every project, inside the total (Gardner)" className={styles.radar}>
          <SkillRadar
            total={current?.intelligences ?? []}
            projects={radarProjects}
            previous={comparing ? previous?.intelligences : undefined}
            previousLabel={period.previousLabel ?? undefined}
          />
        </Panel>
        <Panel title={`${BUCKET_NAME[series.buckets.kind]} time`} subtitle={period.label} className={styles.trend}>
          <TrendChart
            labels={series.buckets.labels}
            minutes={series.minutes}
            previous={comparing ? series.before : undefined}
            currentLabel={period.label}
            previousLabel={period.previousLabel ?? undefined}
          />
        </Panel>
        <Panel title="Time by project" subtitle={`${BUCKET_NAME[series.buckets.kind]}, ${period.label}`} className={styles.trend}>
          <ProjectTimeChart labels={series.buckets.labels} projects={series.byProject} colors={projectColors} />
        </Panel>
        <Panel title="Goals in progress" subtitle="Closest to done first" className={styles.radar}>
          <GoalProgress projects={projects} />
        </Panel>
        <Panel title="Focus report" subtitle="What the last week or month was about" className={styles.wide}>
          <FocusReport />
        </Panel>
        <Panel title="When you work" subtitle={`By weekday and hour a session started, ${period.label}`} className={styles.wide}>
          <TimeOfDayHeatmap cells={current?.timeOfDay ?? []} />
        </Panel>
        <Panel title="Your estimates" subtitle={`Actual against expected time, ${period.label}`} className={styles.wide}>
          <EstimateAccuracy data={current?.estimates} />
        </Panel>
        <Panel title="Your goals" subtitle="Closed goals against their estimate, all time" className={styles.wide}>
          <GoalOutcomes projects={projects} />
        </Panel>
        <Panel title="By category" className={styles.third}>
          <SecondaryChart data={report.byCategory} chartKey="byCat" />
        </Panel>
        <Panel title="By project" className={styles.third}>
          <MainChart data={report.byProject} />
        </Panel>
        <Panel title="By task" className={styles.third}>
          <SecondaryChart data={report.byTask} chartKey="byTask" />
        </Panel>
      </div>
    </div>
  )
}
