/** One of Gardner's multiple intelligences. A fixed catalogue. */
export interface Intelligence {
  id: number;
  key: string;
  name: string;
  color: string;
}

/** How much of a project's time counts towards an intelligence (percent, 1-100). */
export interface IntelligenceWeight {
  idIntelligence: number;
  weight: number;
}

/** What a new project of a category starts with. */
export interface CategoryIntelligenceDefaults {
  idCategory: number;
  weights: IntelligenceWeight[];
}

export interface IntelligenceCatalog {
  intelligences: Intelligence[];
  categoryDefaults: CategoryIntelligenceDefaults[];
}

/** Minutes worked per intelligence (can have decimals: minutes x weight / 100). */
export interface IntelligenceSummaryItem extends Intelligence {
  minutes: number;
}

/** Minutes one project put into one intelligence. */
export interface IntelligenceProjectItem {
  idProject: number;
  idIntelligence: number;
  minutes: number;
}
