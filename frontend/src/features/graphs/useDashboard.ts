import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppData } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import type {
  ActivityRow,
  EstimateAccuracy,
  IntelligenceProjectItem,
  IntelligenceSummaryItem,
  ReportGet,
  TimeOfDayCell,
} from '@/shared/types';
import type { DateRange } from './period';

/** Everything the dashboard shows for one period. */
export interface PeriodData {
  report: ReportGet;
  intelligences: IntelligenceSummaryItem[];
  byProject: IntelligenceProjectItem[];
  activity: ActivityRow[];
  estimates: EstimateAccuracy;
  timeOfDay: TimeOfDayCell[];
}

type State = {
  current: PeriodData | null;
  /** Only when a previous period was asked for. */
  previous: PeriodData | null;
  loading: boolean;
  error: string | null;
};

const fetchPeriod = async (range: DateRange): Promise<PeriodData> => {
  const args = { from: range.from, to: range.to };
  const [report, intelligences, byProject, activity, estimates, timeOfDay] = await Promise.all([
    invoke<ReportGet>('get_summary_report', args),
    invoke<IntelligenceSummaryItem[]>('get_intelligence_summary', args),
    invoke<IntelligenceProjectItem[]>('get_intelligence_summary_by_project', args),
    invoke<ActivityRow[]>('get_activity', args),
    invoke<EstimateAccuracy>('get_estimate_accuracy', args),
    invoke<TimeOfDayCell[]>('get_time_of_day', args),
  ]);
  return { report, intelligences, byProject, activity, estimates, timeOfDay };
};

/**
 * The dashboard's numbers for `range` and, when given, for `previous` to
 * compare with. Everything is derived in the backend, so it is asked again
 * when the period, the sessions or the projects (hence weights) change.
 * Pass ranges with a stable identity (memoised), or it reloads every render.
 * The last result stays while a new one loads, so the page does not flash.
 */
export const useDashboard = (range: DateRange, previous: DateRange | null): State => {
  const { pomodoros, projects } = useAppData();
  const [state, setState] = useState<State>({ current: null, previous: null, loading: true, error: null });
  const request = useRef(0);

  useEffect(() => {
    const id = ++request.current;
    setState((last) => ({ ...last, loading: true }));
    Promise.all([fetchPeriod(range), previous ? fetchPeriod(previous) : Promise.resolve(null)])
      .then(([current, before]) => {
        if (id === request.current) setState({ current, previous: before, loading: false, error: null });
      })
      .catch((error) => {
        if (id === request.current) setState((last) => ({ ...last, loading: false, error: getErrorMessage(error) }));
      });
  }, [pomodoros, projects, range, previous]);

  return state;
};
