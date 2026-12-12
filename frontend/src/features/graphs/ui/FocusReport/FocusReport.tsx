import { useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import Segmented from '@/shared/ui/Segmented';
import type { FocusItem } from '@/shared/types';
import { formatDuration } from '@/shared/utils/duration';
import { getErrorMessage } from '@/shared/utils/errors';
import { changePercent, percentOf } from '../../activity';
import { FOCUS_RANGES, focusRange, type FocusRangeKey } from '../../focusRange';
import { useFocusReport } from '../../useFocusReport';
import styles from './FocusReport.module.css';

/** How many of each group make the "top focus areas". */
const TOP = 3;

const Top = ({ title, items, total }: { title: string; items: FocusItem[]; total: number }) =>
  items.length === 0 ? null : (
    <section aria-label={title}>
      <h4 className={styles.group}>{title}</h4>
      <ul className={styles.list}>
        {items.slice(0, TOP).map((item) => (
          <li key={item.id} className={styles.row}>
            <span className={styles.name}>{item.name}</span>
            <span className={styles.value}>
              {formatDuration(item.minutes)} · {percentOf(item.minutes, total)}%
            </span>
          </li>
        ))}
      </ul>
    </section>
  );

const changeText = (percent: number | null, versus: string) =>
  percent === null
    ? `Nothing in the ${versus} to compare with`
    : percent === 0
      ? `Same as the ${versus}`
      : `${percent > 0 ? '▲' : '▼'} ${Math.abs(percent)}% against the ${versus}`;

/**
 * What the last week or month was about: time and top focus areas against the period
 * before, the notes written in it, and an export of it all as a Markdown file.
 */
const FocusReport = () => {
  const [rangeKey, setRangeKey] = useState<FocusRangeKey>('week');
  const [exporting, setExporting] = useState(false);
  // Today only changes the range when it rolls over to another day.
  const { from, to } = useMemo(() => focusRange(rangeKey, new Date()), [rangeKey]);
  const { report, loading, error } = useFocusReport(from, to);
  const range = FOCUS_RANGES.find((option) => option.value === rangeKey)!;

  const exportMarkdown = async () => {
    setExporting(true);
    try {
      const savedTo = await invoke<string | null>('export_focus_markdown', { from, to });
      if (savedTo) toast.success(`Report exported to ${savedTo}`);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setExporting(false);
    }
  };

  const notes = (report?.days ?? []).flatMap((day) =>
    day.sessions.filter((session) => session.note).map((session) => ({ date: day.date, ...session }))
  );

  return (
    <div className={styles.report}>
      <div className={styles.controls}>
        <Segmented
          label="Report period"
          options={FOCUS_RANGES.map(({ value, label }) => ({ value, label }))}
          value={rangeKey}
          onChange={setRangeKey}
        />
        <button type="button" className={styles.export} onClick={() => void exportMarkdown()} disabled={exporting || !report}>
          {exporting ? 'Exporting…' : 'Export as Markdown'}
        </button>
      </div>

      {error && <p role="alert" className={styles.error}>{error}</p>}

      {report && report.sessionCount === 0 && (
        <p className={styles.empty}>No sessions in the last {range.days} days.</p>
      )}

      {report && report.sessionCount > 0 && (
        <>
          <p className={styles.summary}>
            <strong>{formatDuration(report.totalMinutes)}</strong> in {report.sessionCount}{' '}
            {report.sessionCount === 1 ? 'session' : 'sessions'}
            <span className={styles.change}>
              {changeText(changePercent(report.totalMinutes, report.previousTotalMinutes), `previous ${range.days} days`)}
            </span>
          </p>

          <div className={styles.tops}>
            <Top title="Top projects" items={report.byProject} total={report.totalMinutes} />
            <Top title="Top categories" items={report.byCategory} total={report.totalMinutes} />
            <Top title="Top tasks" items={report.byTask} total={report.totalMinutes} />
          </div>

          {notes.length > 0 && (
            <section aria-label="Notes of the period">
              <h4 className={styles.group}>Notes of the period</h4>
              <ul className={styles.notes}>
                {notes.map((note, index) => (
                  <li key={`${note.date}-${note.time}-${index}`}>
                    <span className={styles.noteMeta}>
                      {note.date} · {note.project} · {note.task}
                    </span>
                    <span>{note.note}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {!report && loading && <p className={styles.empty}>Loading…</p>}
    </div>
  );
};

export default FocusReport;
