import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import CountdownTimer from "../../features/timer/ui/CountdownTimer/CountdownTimer";
import styles from "./PomodoroPage.module.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faAnglesLeft, faAnglesRight } from "@fortawesome/free-solid-svg-icons";
import Card from "@/features/slider/ui/Card/Card";
import CardSkeleton from "@/features/slider/ui/Card/CardSkeleton";
import GraphsSkeleton from "@/features/graphs/GraphsSkeleton";
import BusyBar from "@/shared/ui/BusyBar";
import { SkeletonGroup } from "@/shared/ui/Skeleton";
import { Graphs } from "@/features/graphs/Graphs";
import NavBubbles from "@/features/sidebar/ui/NavBubbles/NavBubbles";
import ProjectDetail from "@/features/slider/ui/ProjectDetail/ProjectDetail";
import LoadStatus from "@/shared/ui/LoadStatus";
import { staggerStyle } from "@/shared/ui/stagger";
import { withViewTransition } from "@/shared/utils/viewTransition";
import useFlingScroll from "@/shared/hooks/useFlingScroll";
import useSwipeNavigation from "@/shared/hooks/useSwipeNavigation";

import { useProjects, usePomodoros, useReports } from "@/shared/context/AppDataContext";

const PomodoroPage = () => {
  const [showSecondPage, setShowSecondPage] = useState(false);

  // Only the page in view can be reached: the other one is `inert`, so Tab never walks
  // into it (focus would scroll the clipped viewport there, leaving the slider and what
  // is on screen out of step). When the page changes, focus follows to the new page's
  // button so keyboard users keep their place.
  const summaryButton = useRef<HTMLButtonElement>(null);
  const timerButton = useRef<HTMLButtonElement>(null);
  const shownBefore = useRef(showSecondPage);
  useEffect(() => {
    if (shownBefore.current === showSecondPage) return; // nothing changed (also on the first render)
    shownBefore.current = showSecondPage;
    (showSecondPage ? timerButton : summaryButton).current?.focus({ preventScroll: true });
  }, [showSecondPage]);
  const flingRef = useFlingScroll();

  const { activeProjects: projects, projects: allProjects } = useProjects();

  // The goal list plays its entrance again every time the page slides into view.
  const [summaryVisits, setSummaryVisits] = useState(0);
  const showSummary = () => {
    setSummaryVisits((visits) => visits + 1);
    setShowSecondPage(true);
  };

  // The card that opens into the detail view and the view itself share a
  // view-transition-name, so the browser morphs one into the other. A name can
  // only exist once at a time: the card has it while it is the origin of a
  // transition that is not showing the detail, the detail has it while shown.
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [originId, setOriginId] = useState<number | null>(null);
  const expandedProject = allProjects.find((project) => project.id === expandedId);

  // The stylesheet animates opening and closing differently; it reads which one runs.
  const withProjectMotion = async (motion: 'open' | 'close', update: () => void) => {
    const root = document.documentElement;
    root.dataset.projectMotion = motion;
    try {
      await withViewTransition(update);
    } finally {
      delete root.dataset.projectMotion;
    }
  };

  const openProject = (projectId: number) => {
    flushSync(() => setOriginId(projectId)); // the old state needs the card named
    void withProjectMotion('open', () => setExpandedId(projectId));
  };
  const closeProject = () => {
    void withProjectMotion('close', () => setExpandedId(null)).then(() => setOriginId(null));
  };
  const { pomodoros } = usePomodoros();
  const { summary, loading, refreshing } = useReports();

  // Two fingers on the trackpad: right to left goes to the metrics, the other way comes back
  // (not out of a project's detail, which has its own way back).
  useSwipeNavigation({
    onSwipeLeft: () => {
      if (!showSecondPage) showSummary();
    },
    onSwipeRight: () => {
      if (showSecondPage && expandedId === null) setShowSecondPage(false);
    },
  });

  return (
    <div className={styles.viewport}>
      <LoadStatus />
      {/* Reloading after the first load shows a subtle bar, and only when it takes a while. */}
      <BusyBar label={refreshing && !loading ? "Updating your summary…" : null} />
      <div
        className={styles.slider}
        style={{
          transform: showSecondPage ? "translateX(-100vw)" : "translateX(0)",
        }}
      >
        {/* First view (Pomodoro) */}
        <div className={styles.page} inert={showSecondPage}>
          <CountdownTimer pomodoros={pomodoros} navigation={<NavBubbles />} />
          <button
            ref={summaryButton}
            onClick={showSummary}
            className={`${styles.navButton} ${styles.rightButton}`}
            aria-label="Show summary"
          >
            <FontAwesomeIcon icon={faAnglesRight} />
          </button>
        </div>

        {/* Second view (Resume) */}
        <div className={styles.page} inert={!showSecondPage}>
          {/* One column for the project cards and the dashboard, so they line up and scroll together. */}
          <div className={styles.summaryScroll}>
            <div className={styles.summary}>
              <section aria-label="Your projects">
                <h2 className={styles.sectionTitle}>Projects</h2>
                {loading ? (
                  <SkeletonGroup label="Loading your projects" className={styles.projectsSection}>
                    {[0, 1, 2].map((slot) => (
                      <div className={styles.item} key={slot}><CardSkeleton /></div>
                    ))}
                  </SkeletonGroup>
                ) : (
                  <div className={styles.projectsSection} key={summaryVisits} ref={flingRef} data-swipe-scroll>
                    {projects.map((el, index) => (
                      <div className={`${styles.item} stagger-item`} style={staggerStyle(index)} key={el.id}>
                        <Card
                          projectId={Number(el.id)}
                          onOpen={openProject}
                          viewTransitionName={originId === el.id && expandedId === null ? 'project-card' : undefined}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
              {loading ? (
                <SkeletonGroup label="Loading your charts">
                  <GraphsSkeleton />
                </SkeletonGroup>
              ) : (
                <Graphs data={summary} />
              )}
            </div>
          </div>
          {expandedProject && (
            <ProjectDetail project={expandedProject} onClose={closeProject} viewTransitionName="project-card" />
          )}
          <button
            ref={timerButton}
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
