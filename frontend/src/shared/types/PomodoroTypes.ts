import { TaskGet } from "./TaskTypes";

export interface PomodoroRecordGet {
  id: number;
  date: Date | string;
  minutes: number;
  projectId: number;
  project: string;
  goalId?: number | null;
  task?: TaskGet;
}

export interface PomodoroRecordPost {
  minutes: number;
  idProject: number;
  idTask: number;
  idGoal?: number;
}

export interface PomodoroRecordPut extends PomodoroRecordPost {
  id: number;
}
