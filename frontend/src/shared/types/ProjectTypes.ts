import type { GoalGet } from "./GoalTypes";

export interface ProjectGet {
  id: number;
  name: string;
  idCategory: number;
  categoryName: string;
  /** Hidden from the pickers and cards; its history is kept. */
  archived: boolean;
  goals?: GoalGet[];
  totalTimeMinutes: number;
  createdAt?: string;
  updatedAt?: string;
  color?: string | null;
}

export interface ProjectPost {
  name: string;
  idCategory: number;
  color: string;
}

export interface ProjectPut extends ProjectPost {
  id: number;
}