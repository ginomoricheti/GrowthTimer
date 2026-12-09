import { useState } from "react";
import CountdownTimer from "../../features/timer/ui/CountdownTimer/CountdownTimer";
import styles from "./PomodoroPage.module.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faAnglesLeft, faAnglesRight } from "@fortawesome/free-solid-svg-icons";
import Card from "@/features/slider/ui/Card/Card";
import { Graphs } from "@/features/graphs/Graphs";
import CustomSidebar from "@/features/sidebar/ui/CustomSidebar/CustomSidebar";
import LoadStatus from "@/shared/ui/LoadStatus";

import { useProjects, usePomodoros, useReports } from "@/shared/context/AppDataContext";

const PomodoroPage = () => {
  const [showSecondPage, setShowSecondPage] = useState(false);

  const { activeProjects: projects } = useProjects();
  const { pomodoros } = usePomodoros();
  const { summary } = useReports();

  return (
    <div className={styles.viewport}>
      <LoadStatus />
      <div
        className={styles.slider}
        style={{
          transform: showSecondPage ? "translateX(-100vw)" : "translateX(0)",
        }}
      >
        <CustomSidebar />
        {/* First view (Pomodoro) */}
        <div className={styles.page}>
          <CountdownTimer pomodoros={pomodoros} />
          <button
            onClick={() => setShowSecondPage(true)}
            className={`${styles.navButton} ${styles.rightButton}`}
            aria-label="Show summary"
          >
            <FontAwesomeIcon icon={faAnglesRight} />
          </button>
        </div>

        {/* Second view (Resume) */}
        <div className={styles.page}>
          <div className={styles.projectsSection}>
            {projects.map((el) => (
              <div className={styles.item} key={el.id}><Card projectId={Number(el.id)} /></div>
            ))}
          </div>
          <div className={styles.chartsSection}> 
            <Graphs data={summary}/>
          </div>
          <button
            onClick={() => setShowSecondPage(false)}
            className={`${styles.navButton} ${styles.leftButton}`}
            aria-label="Back to the timer"
          >
            <FontAwesomeIcon icon={faAnglesLeft} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PomodoroPage;
