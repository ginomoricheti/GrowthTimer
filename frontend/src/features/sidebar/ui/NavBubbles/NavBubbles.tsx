import { useState } from 'react';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBoxArchive,
  faDatabase,
  faFileExport,
  faFlagCheckered,
  faLayerGroup,
  faPen,
  faPlus,
  faRotateLeft,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import BusyBar from '@/shared/ui/BusyBar';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import FloatingBubble from '@/shared/ui/FloatingBubble';
import releaseBubbleFocus from '@/shared/ui/releaseBubbleFocus';
import useDataTransfer from '../../hooks/useDataTransfer';
import CreateGoalPopup from '../popups/CreateGoalPopup/CreateGoalPopup';
import CreateProjectPopup from '../popups/CreateProjectPopup/CreateProjectPopup';
import DeletePopup from '../popups/DeletePopup/DeletePopup';
import EditGoalPopup from '../popups/EditGoalPopup/EditGoalPopup';
import EditProjectPopup from '../popups/EditProjectPopup/EditProjectPopup';
import styles from './NavBubbles.module.css';

type Popup =
  | 'createProject'
  | 'editProject'
  | 'deleteProject'
  | 'createGoal'
  | 'editGoal'
  | 'deleteGoal'
  | null;

type NavAction = { label: string; icon: IconDefinition; onSelect: () => void };

/** Room for the title, the padding and each action, so the open bubble fits its list. */
const bubbleHeight = (actions: number) => `${60 + actions * 40}px`;

type NavBubbleProps = { icon: IconDefinition; label: string; actions: NavAction[] };

/** One entry of the navigation: a bubble that opens, on hover or focus, into its list of actions. */
const NavBubble = ({ icon, label, actions }: NavBubbleProps) => (
  <FloatingBubble icon={icon} label={label} width="240px" height={bubbleHeight(actions.length)}>
    <h2 className={styles.title}>{label}</h2>
    <ul className={styles.actions}>
      {actions.map((action) => (
        <li key={action.label}>
          <button
            type="button"
            className={styles.action}
            onClick={action.onSelect}
          >
            <FontAwesomeIcon icon={action.icon} fixedWidth />
            <span>{action.label}</span>
          </button>
        </li>
      ))}
    </ul>
  </FloatingBubble>
);

/** Projects, goals and data: the app's navigation, as bubbles like the day and the notepad. */
const NavBubbles = () => {
  const [popup, setPopup] = useState<Popup>(null);
  const closePopup = () => {
    setPopup(null);
    releaseBubbleFocus();
  };
  const dismissRestore = () => {
    data.cancelRestore();
    releaseBubbleFocus();
  };
  const data = useDataTransfer();

  return (
    <>
      <NavBubble
        icon={faLayerGroup}
        label="Projects"
        actions={[
          { label: 'Create Project', icon: faPlus, onSelect: () => setPopup('createProject') },
          { label: 'Edit Project', icon: faPen, onSelect: () => setPopup('editProject') },
          { label: 'Delete Projects', icon: faTrash, onSelect: () => setPopup('deleteProject') },
        ]}
      />
      <NavBubble
        icon={faFlagCheckered}
        label="Goals"
        actions={[
          { label: 'Create Goal', icon: faPlus, onSelect: () => setPopup('createGoal') },
          { label: 'Edit Goal', icon: faPen, onSelect: () => setPopup('editGoal') },
          { label: 'Delete Goals', icon: faTrash, onSelect: () => setPopup('deleteGoal') },
        ]}
      />
      <NavBubble
        icon={faDatabase}
        label="Data"
        actions={[
          { label: 'Export sessions (CSV)', icon: faFileExport, onSelect: () => void data.exportSessions('csv') },
          { label: 'Export sessions (JSON)', icon: faFileExport, onSelect: () => void data.exportSessions('json') },
          { label: 'Back up database', icon: faBoxArchive, onSelect: () => void data.backupDatabase() },
          { label: 'Restore backup', icon: faRotateLeft, onSelect: data.askRestore },
        ]}
      />

      <BusyBar label={data.busy} />

      <CreateProjectPopup isOpen={popup === 'createProject'} onClose={closePopup} />
      <EditProjectPopup isOpen={popup === 'editProject'} onClose={closePopup} />
      <DeletePopup isOpen={popup === 'deleteProject'} onClose={closePopup} type="project" />
      <CreateGoalPopup isOpen={popup === 'createGoal'} onClose={closePopup} />
      <EditGoalPopup isOpen={popup === 'editGoal'} onClose={closePopup} />
      <DeletePopup isOpen={popup === 'deleteGoal'} onClose={closePopup} type="goal" />

      <ConfirmDialog
        isOpen={data.isRestoreConfirmOpen}
        title="Restore a backup?"
        message="This replaces ALL your current projects, goals and sessions with the contents of the backup you pick. Your current data is saved next to the database first, but the app cannot undo the restore for you."
        onDismiss={dismissRestore}
        actions={[
          { label: 'Cancel', onClick: dismissRestore },
          {
            label: 'Choose a backup…',
            tone: 'danger',
            onClick: () => {
              void data.restore();
              releaseBubbleFocus();
            },
          },
        ]}
      />
    </>
  );
};

export default NavBubbles;
