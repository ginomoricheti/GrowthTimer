import type { GoalGet } from "./GoalTypes";

export interface ProjectGet {
  id: number;
  name: string;
  categoryName: string;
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