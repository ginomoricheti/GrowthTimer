import type { GoalGet } from "./GoalTypes";
import type { IntelligenceWeight } from "./IntelligenceTypes";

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
  /** The intelligences this project works, the main one first. */
  intelligences?: IntelligenceWeight[];
}

export interface ProjectPost {
  name: string;
  idCategory: number;
  color: string;
  /** Left out, the category's defaults apply (create) or the current ones are kept (update). */
  intelligences?: IntelligenceWeight[];
}

export interface ProjectPut extends ProjectPost {
  id: number;
}