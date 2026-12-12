import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { useAppData, useIntentions } from '@/shared/context/AppDataContext';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';
import { toLocalDateStr } from '@/shared/utils/date';
import { splitByDay } from '../../intentions';
import IntentionItems from '../IntentionItems/IntentionItems';

type CarryOverDialogProps = {
  /** Something else is asking for the user's attention first: wait. */
  hold?: boolean;
};

/**
 * Once the day an intention was for is past, asks about it: carry it over to today, let it go,
 * or mark it done. It opens once per launch; "Decide later" leaves them open, and they are
 * asked about again next time, never deleted.
 */
const CarryOverDialog = ({ hold = false }: CarryOverDialogProps) => {
  const { loading } = useAppData();
  const { intentions } = useIntentions();
  const today = toLocalDateStr(new Date());
  const earlier = useMemo(() => splitByDay(intentions, today).earlier, [intentions, today]);

  const [dismissed, setDismissed] = useState(false);
  // Opens at most once, when there is something to ask about; deciding about the last
  // one then closes it by itself.
  const [opened, setOpened] = useState(false);
  const everOpened = useRef(false);
  useEffect(() => {
    if (!loading && !hold && !everOpened.current && earlier.length > 0) {
      everOpened.current = true;
      setOpened(true);
    }
  }, [loading, hold, earlier.length]);

  const isOpen = opened && !dismissed && earlier.length > 0;

  return (
    <Dialog open={isOpen} onClose={() => setDismissed(true)} className="relative z-50">
      <div className={dialog.overlay} />
      <div className={dialog.wrap}>
        <AnchoredPanel className={`${dialog.panel} ${dialog.scroll}`}>
          <Dialog.Title className={dialog.title}>What about these?</Dialog.Title>
          <Dialog.Description className={dialog.text}>
            You meant to do these on an earlier day. Carry each one over to today, or let it go: both are fine.
          </Dialog.Description>

          <IntentionItems intentions={earlier} today={today} />

          <div className={dialog.actions}>
            <button className={dialog.btn} onClick={() => setDismissed(true)}>
              Decide later
            </button>
          </div>
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default CarryOverDialog;
