import { useRef, useState } from "react";
import styles from "./CustomSidebar.module.css";
import { faBook, faFolder, faBullseye, faDatabase } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import SidebarMenuItem from "../SidebarMenuItem/SidebarMenuItem";
import CreateGoalPopup from "../SidebarMenuItem/CreateGoalPopup/CreateGoalPopup";
import CreateProjectPopup from "../SidebarMenuItem/CreateProjectPopup/CreateProjectPopup";
import DeletePopup from "../SidebarMenuItem/DeletePopup/DeletePopup";
import EditGoalPopup from "../SidebarMenuItem/EditGoalPopup/EditGoalPopup";
import EditProjectPopup from "../SidebarMenuItem/EditProjectPopup/EditProjectPopup";
import ConfirmDialog from "@/shared/ui/ConfirmDialog";
import BusyBar from "@/shared/ui/BusyBar";
import useDataTransfer from "../../hooks/useDataTransfer";
import { faGithub, faReddit } from '@fortawesome/free-brands-svg-icons';
import { openUrl } from '@tauri-apps/plugin-opener';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';

type Popup =
  | 'createProject'
  | 'editProject'
  | 'deleteProject'
  | 'createGoal'
  | 'editGoal'
  | 'deleteGoal'
  | null;

const CustomSidebar = () => {
  const [expanded, setExpanded] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const closePopup = () => setPopup(null);
  const data = useDataTransfer();
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSidebar = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setExpanded(true);
  };

  const hideSidebar = () => {
    hoverTimeoutRef.current = setTimeout(() => setExpanded(false), 200);
  };

  const openLink = async (url: string) => {
    try {
      await openUrl(url);
    } catch (error) {
      toast.error(`The link could not be opened: ${getErrorMessage(error)}`);
    }
  };

  return (
    <div
      className={styles.sidebarContainer}
      onMouseEnter={showSidebar}
      onMouseLeave={hideSidebar}
      style={{ width: expanded ? "250px" : "50px" }}
    >
      <div className={styles.menu}>
        <SidebarMenuItem
          icon={faFolder}
          label="Projects"
          expanded={expanded}
          actions={[
            { label: "Create Project", onSelect: () => setPopup('createProject') },
            { label: "Edit Project", onSelect: () => setPopup('editProject') },
            { label: "Delete Projects", onSelect: () => setPopup('deleteProject') },
          ]}
        />
        <SidebarMenuItem
          icon={faBullseye}
          label="Goals"
          expanded={expanded}
          actions={[
            { label: "Create Goal", onSelect: () => setPopup('createGoal') },
            { label: "Edit Goal", onSelect: () => setPopup('editGoal') },
            { label: "Delete Goals", onSelect: () => setPopup('deleteGoal') },
          ]}
        />
        <SidebarMenuItem
          icon={faDatabase}
          label="Data"
          expanded={expanded}
          actions={[
            { label: "Export sessions (CSV)", onSelect: () => void data.exportSessions('csv') },
            { label: "Export sessions (JSON)", onSelect: () => void data.exportSessions('json') },
            { label: "Back up database", onSelect: () => void data.backupDatabase() },
            { label: "Restore backup", onSelect: data.askRestore },
          ]}
        />
      </div>

      <div className={styles.footer} style={{ flexDirection: expanded ? "row" : "column", alignItems: "center" }}>
        <button type="button" aria-label="Project page on GitHub" onClick={() => openLink("https://github.com/ginomoricheti/GrowthTimer")} className={styles.footerIcon}>
          <FontAwesomeIcon icon={faBook} fixedWidth />
        </button>
        <button type="button" aria-label="Author on GitHub" onClick={() => openLink("https://github.com/ginomoricheti")} className={styles.footerIcon}>
          <FontAwesomeIcon icon={faGithub} fixedWidth />
        </button>
        <button type="button" aria-label="Author on Reddit" onClick={() => openLink("https://www.reddit.com/user/Thought_Trick/")} className={styles.footerIcon}>
          <FontAwesomeIcon icon={faReddit} fixedWidth />
        </button>
      </div>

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
        onDismiss={data.cancelRestore}
        actions={[
          { label: "Cancel", onClick: data.cancelRestore },
          { label: "Choose a backup…", tone: "danger", onClick: () => void data.restore() },
        ]}
      />
    </div>
  );
};

export default CustomSidebar;
