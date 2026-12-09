import { Dialog } from '@headlessui/react';
import type { DaySummary } from './aggregate';
import { formatDay, formatDuration } from './format';

type DayDetailsProps = {
  /** The day to show, or null to keep the dialog closed. */
  day: DaySummary | null;
  onClose: () => void;
};

/** What was done on one day: total, per project and each session. */
const DayDetails = ({ day, onClose }: DayDetailsProps) => (
  <Dialog open={day !== null} onClose={onClose} className="relative z-[10000]">
    <div className="fixed inset-0 bg-black/70" aria-hidden="true" />
    <div className="fixed inset-0 flex items-center justify-center p-4">
      <Dialog.Panel className="w-full min-w-[320px] max-w-lg rounded-2xl border border-[#444] bg-[#2a2a2a] p-8 text-white shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Dialog.Title className="text-xl font-bold">Daily activity</Dialog.Title>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md bg-transparent! p-1 text-2xl leading-none text-[#888]! hover:bg-[#444]! hover:text-white!"
          >
            ×
          </button>
        </div>

        {day && (
          <div className="space-y-5 leading-relaxed">
            <Dialog.Description className="rounded-lg border border-[#333] bg-[#1a1a1a] p-4 text-base font-semibold text-[#53ae5e]">
              {formatDay(day.date)}
            </Dialog.Description>

            {day.minutes > 0 ? (
              <>
                <p className="text-center text-lg font-bold text-[#53ae5e]">{formatDuration(day.minutes)}</p>

                <section>
                  <h3 className="font-bold">Projects</h3>
                  <ul className="mt-2 space-y-1.5">
                    {day.projects.map(({ project, minutes }) => (
                      <li key={project} className="flex justify-between">
                        <span>{project}</span>
                        <span className="text-[#888]">{formatDuration(minutes)}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <h3 className="font-bold">Sessions</h3>
                  <ul className="mt-2 max-h-36 overflow-y-auto">
                    {day.entries.map(({ at, minutes, taskName }, i) => (
                      <li key={i} className="flex justify-between border-b border-[#333] py-1.5 text-sm">
                        <span>
                          {taskName ?? '—'}
                          <span className="ml-2.5 text-xs text-[#888]">{at.toLocaleTimeString()}</span>
                        </span>
                        <span className="self-center text-[#888]">{formatDuration(minutes)}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <p className="text-[#888]">
                  Main project: <span className="text-white">{day.mainProject ?? '—'}</span>
                </p>
              </>
            ) : (
              <div className="px-5 py-10 text-center text-[#888]">
                <p className="mb-2 text-base">No activity recorded</p>
                <p className="text-sm text-[#666]">No productivity data for this day</p>
              </div>
            )}
          </div>
        )}
      </Dialog.Panel>
    </div>
  </Dialog>
);

export default DayDetails;
