import { Dialog } from '@headlessui/react';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';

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

// `!` because the global button rule (index.css) would otherwise win over the utilities.
const TONE: Record<NonNullable<ConfirmAction['tone']>, string> = {
  primary: 'bg-white! text-black! hover:bg-gray-300!',
  neutral: 'bg-gray-600! text-white! hover:bg-gray-500!',
  danger: 'bg-red-600! text-white! hover:bg-red-500!',
};

/** A message with a handful of choices. */
const ConfirmDialog = ({ isOpen, title, message, actions, onDismiss }: ConfirmDialogProps) => (
  <Dialog open={isOpen} onClose={onDismiss ?? (() => {})} className="relative z-50">
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
    <div className="fixed inset-0 flex items-center justify-center p-4">
      <AnchoredPanel className="w-full max-w-md space-y-6 rounded-2xl bg-[#2e2e2e] p-6 text-white shadow-lg">
        <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
        <Dialog.Description className="text-sm text-gray-300">{message}</Dialog.Description>
        <div className="flex flex-wrap justify-end gap-3">
          {actions.map(({ label, onClick, tone = 'neutral' }) => (
            <button key={label} type="button" className={`rounded px-4 py-2 ${TONE[tone]}`} onClick={onClick}>
              {label}
            </button>
          ))}
        </div>
      </AnchoredPanel>
    </div>
  </Dialog>
);

export default ConfirmDialog;
