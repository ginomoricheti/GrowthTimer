import { useProjects } from "@/shared/context/AppDataContext";
import { activeGoal } from "@/shared/utils/goals";
import styles from './Card.module.css';

type CardProps = {
  projectId: number;
  /** Opens the project's detail view. */
  onOpen?: (projectId: number) => void;
  /** Set while this card is the one morphing into (or out of) the detail view. */
  viewTransitionName?: string;
};

const Card = ({ projectId, onOpen, viewTransitionName }: CardProps) => {
  const { projects } = useProjects();

  const data = projects.find(p => p.id === projectId);
  if (!data) return null;

  const hours = Math.floor(data.totalTimeMinutes / 60);

  const currentGoal = activeGoal(data.goals);

  const truncateText = (text: string, maxLenght: number) => {
    if (text.length > maxLenght) {
      return text.slice(0, 6) + "...";
    }
    return text;
  }

  let goalInfo = null;
  if (currentGoal) {
    const remainingMinutes = Math.max(currentGoal.targetMinutes - currentGoal.completedMinutes, 0);
    const remainingHours = Math.floor(remainingMinutes / 60);
    const remainingMins = remainingMinutes % 60;

    goalInfo = (
      <>
        <div className={styles.activeGoal}>
          <p>
            <span>Actual Goal:</span> {truncateText(currentGoal.title, 12)}
          </p>
          <p>
            <span>Remaining:</span> {remainingHours}h {remainingMins}m
          </p>
        </div>
      </>
    );
  } else {
    goalInfo =
      <>
        <p><span>Actual Goal:</span> No available goals</p>
      </>
  }

  return (
    <button
      type="button"
      className={styles.cardBox}
      style={{ viewTransitionName }}
      onClick={() => onOpen?.(projectId)}
      aria-label={`Open ${data.name} details`}
      data-project-card={projectId}
    >
      <p className={styles.time}><span>{hours}h</span></p>
      <h3>{truncateText(data.name, 15)}</h3>
      <div className={styles.details}>
        {goalInfo}
      </div>
    </button>
  );
};

export default Card;
