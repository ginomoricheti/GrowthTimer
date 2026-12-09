import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppData } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import type { IntelligenceSummaryItem } from '@/shared/types';

type State = {
  total: IntelligenceSummaryItem[];
  recent: IntelligenceSummaryItem[];
  loading: boolean;
  error: string | null;
};

/**
 * Minutes per intelligence, all time and since `since` ('YYYY-MM-DD').
 * Derived in the backend, so it is asked again whenever sessions or projects
 * (hence weights) change.
 */
export const useIntelligenceSummary = (since: string): State => {
  const { pomodoros, projects } = useAppData();
  const [state, setState] = useState<State>({ total: [], recent: [], loading: true, error: null });

  useEffect(() => {
    let current = true;
    Promise.all([
      invoke<IntelligenceSummaryItem[]>('get_intelligence_summary', { since: null }),
      invoke<IntelligenceSummaryItem[]>('get_intelligence_summary', { since }),
    ])
      .then(([total, recent]) => current && setState({ total, recent, loading: false, error: null }))
      .catch((error) => current && setState((previous) => ({ ...previous, loading: false, error: getErrorMessage(error) })));
    return () => {
      current = false;
    };
  }, [pomodoros, projects, since]);

  return state;
};
