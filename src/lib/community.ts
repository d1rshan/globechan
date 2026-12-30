export const CATEGORIES = {
  feature: 'Feature',
  improvement: 'Improvement',
  bug: 'Bug',
  country: 'Explore country',
} as const;
export type Category = keyof typeof CATEGORIES;

export const STATUSES = {
  open: 'Open',
  planned: 'Planned',
  'in-progress': 'In progress',
  shipped: 'Shipped',
} as const;
export type IdeaStatus = keyof typeof STATUSES;

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && Object.hasOwn(CATEGORIES, value);
}
export function isIdeaStatus(value: unknown): value is IdeaStatus {
  return typeof value === 'string' && Object.hasOwn(STATUSES, value);
}

export const IDEA_LIMITS = { titleMin: 5, titleMax: 90, descriptionMin: 10, descriptionMax: 1000 } as const;

export interface IdeaDraft {
  category: Category;
  title: string;
  description: string;
  question: boolean;
}

export interface Idea extends IdeaDraft {
  id: string;
  status: IdeaStatus;
  pinned: boolean;
  votes: number;
  voted: boolean;
}

export interface CommunityBoard {
  ideas: Idea[];
  more: boolean;
}

export interface BoardQuery {
  category: Category | null;
  sort: 'top' | 'new';
  hidden: boolean;
  page: number;
}

export type Moderation = { status: IdeaStatus } | { hidden: boolean } | { pinned: boolean };
