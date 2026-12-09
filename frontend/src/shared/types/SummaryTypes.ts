export interface ProjectSummaryItemGet {
  id: number;
  projectName: string;
  color: string | null;
  totalMinutes: number;
  uniqueTasks: number;
}

export interface CategorySummaryItemGet {
  id: number;
  categoryName: string;
  color: string;
  totalMinutes: number;
  uniqueTasks: number;
}

export interface TaskSummaryItemGet {
  id: number;
  taskName: string;
  color: string | null;
  totalMinutes: number;
  uniqueProjects: number;
}

export interface ReportGet {
  byProject: ProjectSummaryItemGet[];
  byCategory: CategorySummaryItemGet[];
  byTask: TaskSummaryItemGet[];
}
