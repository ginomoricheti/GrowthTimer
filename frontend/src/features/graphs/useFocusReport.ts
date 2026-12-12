import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppData } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import type { FocusReport } from '@/shared/types';

type State = { report: FocusReport | null; loading: boolean; error: string | null };

/**
 * The focus report for a period, asked again when the sessions change. The last report
 * stays while a new one loads, so the panel does not flash.
 */
export const useFocusReport = (from: string, to: string): State => {
  const { pomodoros } = useAppData();
  const [state, setState] = useState<State>({ report: null, loading: true, error: null });
  const request = useRef(0);

  useEffect(() => {
    const id = ++request.current;
    setState((last) => ({ ...last, loading: true }));
    invoke<FocusReport>('get_focus_report', { from, to })
      .then((report) => {
        if (id === request.current) setState({ report, loading: false, error: null });
      })
      .catch((error) => {
        if (id === request.current) setState((last) => ({ ...last, loading: false, error: getErrorMessage(error) }));
      });
  }, [pomodoros, from, to]);

  return state;
};
