import { Dialog } from '@headlessui/react';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';

export type ConfirmAction = {
  label: string;
  onClick: () => void;
  /** `primary` is the safe default, `danger` throws something away. */
  tone?: 'primary' | 'neutral' | 'danger';
};

type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  message: string;
  actions: ConfirmAction[];
  /** Escape / click outside. Omit it to force the user to pick one of the actions. */
  onDismiss?: () => void;
};

const TONE: Record<NonNullable<ConfirmAction['tone']>, string> = {
  primary: `${dialog.btn} ${dialog.primary}`,
  neutral: dialog.btn,
  danger: `${dialog.btn} ${dialog.danger}`,
};

/**
 * A message with a handful of choices. It stacks above the day details (10000) and the
 * task timeline (10001), which open it from inside: a dialog must sit over its parent.
 */
const ConfirmDialog = ({ isOpen, title, message, actions, onDismiss }: ConfirmDialogProps) => (
  <Dialog open={isOpen} onClose={onDismiss ?? (() => {})} className="relative z-[10002]">
    <div className={dialog.overlay} />
    <div className={dialog.wrap}>
      <AnchoredPanel className={dialog.panel}>
        <Dialog.Title className={dialog.title}>{title}</Dialog.Title>
        <Dialog.Description className={dialog.text}>{message}</Dialog.Description>
        <div className={dialog.actions}>
          {actions.map(({ label, onClick, tone = 'neutral' }) => (
            <button key={label} type="button" className={TONE[tone]} onClick={onClick}>
              {label}
            </button>
          ))}
        </div>
      </AnchoredPanel>
    </div>
  </Dialog>
);

export default ConfirmDialog;
