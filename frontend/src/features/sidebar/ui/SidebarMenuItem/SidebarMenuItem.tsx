import { useState } from "react";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import styles from "./SidebarMenuItem.module.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export interface MenuAction {
  label: string;
  onSelect: () => void;
}

interface SidebarMenuItemProps {
  icon: IconDefinition;
  label: string;
  actions: MenuAction[];
  expanded: boolean;
}

/** A menu entry that unfolds a list of actions while the sidebar is expanded. */
const SidebarMenuItem = ({ icon, label, actions, expanded }: SidebarMenuItemProps) => {
  const [open, setOpen] = useState(false);

  return (
    <div className={styles.menuItem}>
      <button
        type="button"
        className={`${styles.menuButton} ${expanded ? '' : styles.collapsed}`}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <FontAwesomeIcon icon={icon} fixedWidth />
        {expanded && <span className={styles.menuLabel}>{label}</span>}
      </button>

      {expanded && open && (
        <div className={styles.subMenu}>
          {actions.map(({ label: actionLabel, onSelect }) => (
            <button
              key={actionLabel}
              type="button"
              className={`${styles.menuButton} ${styles.subItem}`}
              onClick={onSelect}
            >
              <FontAwesomeIcon icon={icon} fixedWidth />
              <span className={styles.menuLabel}>{actionLabel}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SidebarMenuItem;
