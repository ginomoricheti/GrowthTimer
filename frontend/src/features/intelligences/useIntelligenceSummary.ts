import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppData } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import type { IntelligenceProjectItem, IntelligenceSummaryItem } from '@/shared/types';

type State = {
  total: IntelligenceSummaryItem[];
  byProject: IntelligenceProjectItem[];
  loading: boolean;
  error: string | null;
};

/**
 * Minutes per intelligence, and per project within each, since `since`
 * ('YYYY-MM-DD'; null for all time). Derived in the backend, so it is asked
 * again whenever sessions or projects (hence weights) change.
 */
export const useIntelligenceSummary = (since: string | null): State => {
  const { pomodoros, projects } = useAppData();
  const [state, setState] = useState<State>({ total: [], byProject: [], loading: true, error: null });

  useEffect(() => {
    let current = true;
    Promise.all([
      invoke<IntelligenceSummaryItem[]>('get_intelligence_summary', { since }),
      invoke<IntelligenceProjectItem[]>('get_intelligence_summary_by_project', { since }),
    ])
      .then(([total, byProject]) => current && setState({ total, byProject, loading: false, error: null }))
      .catch((error) => current && setState((previous) => ({ ...previous, loading: false, error: getErrorMessage(error) })));
    return () => {
      current = false;
    };
  }, [pomodoros, projects, since]);

  return state;
};
