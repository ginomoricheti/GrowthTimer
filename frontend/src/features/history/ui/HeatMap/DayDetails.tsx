import { Dialog } from '@headlessui/react';
import type { DaySummary } from './aggregate';
import { formatDay, formatDuration } from './format';
import SessionRow from './SessionRow';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';
import styles from './DayDetails.module.css';

type DayDetailsProps = {
  /** The day to show, or null to keep the dialog closed. */
  day: DaySummary | null;
  onClose: () => void;
};

/** What was done on one day: total, per project and each session. */
const DayDetails = ({ day, onClose }: DayDetailsProps) => (
  <Dialog open={day !== null} onClose={onClose} className="relative z-[10000]">
    <div className={dialog.overlay} aria-hidden="true" />
    <div className={dialog.wrap}>
      <AnchoredPanel className={`${dialog.panel} ${dialog.scroll} ${styles.wide} snap-y snap-proximity overscroll-contain scroll-smooth`}>
        <div className="mb-6 flex items-center justify-between gap-4">
          <Dialog.Title className={dialog.title}>Daily activity</Dialog.Title>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`${dialog.btn} ${dialog.ghost} ${styles.close}`}
          >
            ×
          </button>
        </div>

        {day && (
          <div className="space-y-5 leading-relaxed">
            <Dialog.Description className="rounded-lg border border-(color:--border) bg-(--surface-2) p-4 text-base font-semibold text-(color:--positive)">
              {formatDay(day.date)}
            </Dialog.Description>

            {day.minutes > 0 ? (
              <>
                <p className="text-center text-lg font-bold text-(color:--positive)">{formatDuration(day.minutes)}</p>

                <section>
                  <h3 className="font-bold">Projects</h3>
                  <ul className="mt-2 space-y-1.5">
                    {day.projects.map(({ project, minutes }) => (
                      <li key={project} className="flex justify-between">
                        <span>{project}</span>
                        <span className="text-(color:--text-muted)">{formatDuration(minutes)}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <h3 className="font-bold">Sessions</h3>
                  <ul className="mt-2">
                    {day.entries.map((entry, index) => (
                      <SessionRow key={entry.id} entry={entry} index={index} />
                    ))}
                  </ul>
                </section>

                <p className="text-(color:--text-muted)">
                  Main project: <span>{day.mainProject ?? '—'}</span>
                </p>
              </>
            ) : (
              <div className="px-5 py-10 text-center text-(color:--text-muted)">
                <p className="mb-2 text-base">No activity recorded</p>
                <p className="text-sm text-(color:--text-muted)">No productivity data for this day</p>
              </div>
            )}
          </div>
        )}
      </AnchoredPanel>
    </div>
  </Dialog>
);

export default DayDetails;
