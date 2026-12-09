import type { CSSProperties, ReactNode } from 'react';
import styles from './Skeleton.module.css';

type SkeletonProps = {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  radius?: CSSProperties['borderRadius'];
  className?: string;
};

/** A grey shimmering block standing where content will be. Decorative: the group around it announces the wait. */
export const Skeleton = ({ width = '100%', height = '1em', radius = 8, className = '' }: SkeletonProps) => (
  <span
    className={`${styles.skeleton} ${className}`}
    style={{ width, height, borderRadius: radius }}
    aria-hidden="true"
  />
);

type SkeletonGroupProps = {
  /** What is loading, read out to screen readers. */
  label: string;
  className?: string;
  children: ReactNode;
};

/** Wraps skeletons so the wait is announced once, instead of once per block. */
export const SkeletonGroup = ({ label, className, children }: SkeletonGroupProps) => (
  <div className={className} role="status" aria-busy="true" aria-live="polite">
    <span className="sr-only">{label}</span>
    {children}
  </div>
);
