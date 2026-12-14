import { Dialog } from '@headlessui/react';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import dialog from './dialog.module.css';

type DialogHeaderProps = {
  /** The icon of the bubble the dialog opened from. */
  icon: IconDefinition;
  title: string;
  /** Adds a close button, for dialogs that have no Cancel of their own up front. */
  onClose?: () => void;
};

/** The top of a dialog: the icon of where it came from, and its title. */
const DialogHeader = ({ icon, title, onClose }: DialogHeaderProps) => (
  <div className={dialog.header}>
    <span className={dialog.icon} aria-hidden="true">
      <FontAwesomeIcon icon={icon} />
    </span>
    <Dialog.Title className={dialog.title}>{title}</Dialog.Title>
    {onClose && (
      <button type="button" className={dialog.close} onClick={onClose} aria-label="Close">
        <FontAwesomeIcon icon={faXmark} />
      </button>
    )}
  </div>
);

export default DialogHeader;
