import { useState } from "react";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import styles from "./SidebarMenuItem.module.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import CreateGoalPopup from "./CreateGoalPopup/CreateGoalPopup";
import CreateProjectPopup from "./CreateProjectPopup/CreateProjectPopup";
import DeletePopup from "./DeletePopup/DeletePopup";

interface SubItem {
  label: string;
  subItems?: SubItem[];
}

interface SidebarMenuItemProps {
  icon: IconDefinition;
  label?: string;
  subItems?: SubItem[];
  expanded: boolean;
  level?: number;
}

type ActivePopup = 'goal' | 'project' | 'deleteGoal' | 'deleteProject' | null;

const SidebarMenuItem = ({
  icon,
  label,
  subItems,
  expanded,
  level = 0,
}: SidebarMenuItemProps) => {
  const [open, setOpen] = useState(false);
  const [activePopup, setActivePopup] = useState<ActivePopup>(null);

  const toggleSubMenu = () => {
    if (subItems) setOpen(!open);
  };

  const handleItemClick = (itemLabel: string) => {
    if (itemLabel === "Create Goal") {
      setActivePopup('goal');
    } else if (itemLabel === "Create Project") {
      setActivePopup('project');
    } else if (itemLabel === "Delete Goals") {
      setActivePopup('deleteGoal');
    } else if (itemLabel === "Delete Projects") {
      setActivePopup('deleteProject');
    } else {
      if (subItems) {
        toggleSubMenu();
      }
    }
  };

  const closePopup = () => {
    setActivePopup(null);
  };

  return (
    <>
      <div className={styles.menuItem}>
        <div
          className={styles.menuButton}
          onClick={() => handleItemClick(label || '')}
          style={{ paddingLeft: 10 + level * 15 }}
        >
          <FontAwesomeIcon icon={icon} />
          {expanded && <span className={styles.menuLabel}>{label}</span>}
        </div>
        {subItems && expanded && open && (
          <div className={styles.subMenu}>
            {subItems.map((item) => (
              <SidebarMenuItem
                key={item.label}
                icon={icon}
                label={item.label}
                subItems={item.subItems}
                expanded={expanded}
                level={level + 1}
              />
            ))}
          </div>
        )}
      </div>

      {/* Popup for create a Goal */}
      <CreateGoalPopup
        isOpen={activePopup === 'goal'}
        onClose={closePopup}
      />

      {/* Popup for create a Project */}
      <CreateProjectPopup
        isOpen={activePopup === 'project'}
        onClose={closePopup}
      />

      {/* Popup for delete a Goal */}
      <DeletePopup
        isOpen={activePopup === 'deleteGoal'}
        onClose={closePopup}
        type="goal"
      />

      {/* Popup for delete a Project */}
      <DeletePopup
        isOpen={activePopup === 'deleteProject'}
        onClose={closePopup}
        type="project"
      />
    </>
  );
};

export default SidebarMenuItem;