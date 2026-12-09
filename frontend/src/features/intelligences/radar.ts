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

/** Past this many polygons the radar stops being readable. */
export const MAX_PROJECT_LAYERS = 6;

/** Id of the layer that gathers the projects beyond the limit. */
export const OTHERS_ID = -1;

/**
 * One polygon per project, aligned to the axes of the total. Projects without
 * work in the period are left out; the biggest project comes first so the
 * smaller ones are drawn over it. Only the `limit` biggest are drawn on their
 * own: the rest are added up in one grey "Others" polygon, so the layers still
 * add up to the total.
 */
export const projectLayers = (
  total: IntelligenceSummaryItem[],
  rows: IntelligenceProjectItem[],
  projects: { id: number; name: string; color?: string | null }[],
  limit: number = MAX_PROJECT_LAYERS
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
  const sorted = [...layers.values()].sort((a, b) => size(b) - size(a));
  if (sorted.length <= limit) return sorted;

  const others: RadarProject = {
    id: OTHERS_ID,
    name: 'Others',
    color: FALLBACK_PROJECT_COLOR,
    minutes: total.map((_, axis) => sorted.slice(limit).reduce((sum, layer) => sum + layer.minutes[axis], 0)),
  };
  return [...sorted.slice(0, limit), others];
};

/** `#rrggbb` + alpha as `#rrggbbaa`; anything else is returned as it is. */
export const withAlpha = (color: string, alpha: string): string => (/^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color);
