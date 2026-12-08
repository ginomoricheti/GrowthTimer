export interface TaskGet {
  id: number;
  name: string;
  color?: string;
  totalTimeMinutes: number;
}

export interface TaskPost {
  name: string;
}
