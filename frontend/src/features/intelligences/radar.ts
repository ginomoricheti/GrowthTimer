import type { IntelligenceProjectItem, IntelligenceSummaryItem } from '@/shared/types';

export interface RadarProject {
  id: number;
  name: string;
  /** The colour picked when the project was created. */
  color: string;
  /** Minutes on each axis, in the order of the total's intelligences. */
  minutes: number[];
}

export const FALLBACK_PROJECT_COLOR = '#9CA3AF';

/**
 * One polygon per project, aligned to the axes of the total. Projects without
 * work in the period are left out; the biggest project comes first so the
 * smaller ones are drawn over it.
 */
export const projectLayers = (
  total: IntelligenceSummaryItem[],
  rows: IntelligenceProjectItem[],
  projects: { id: number; name: string; color?: string | null }[]
): RadarProject[] => {
  const axisOf = new Map(total.map((item, index) => [item.id, index]));
  const layers = new Map<number, RadarProject>();

  for (const row of rows) {
    const axis = axisOf.get(row.idIntelligence);
    const project = projects.find((candidate) => candidate.id === row.idProject);
    if (axis === undefined || !project || row.minutes <= 0) continue;
    const layer = layers.get(project.id) ?? {
      id: project.id,
      name: project.name,
      color: project.color ?? FALLBACK_PROJECT_COLOR,
      minutes: total.map(() => 0),
    };
    layer.minutes[axis] += row.minutes;
    layers.set(project.id, layer);
  }

  const size = (layer: RadarProject) => layer.minutes.reduce((sum, value) => sum + value, 0);
  return [...layers.values()].sort((a, b) => size(b) - size(a));
};

/** `#rrggbb` + alpha as `#rrggbbaa`; anything else is returned as it is. */
export const withAlpha = (color: string, alpha: string): string => (/^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color);
