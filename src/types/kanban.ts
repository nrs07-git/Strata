import type { CardStatus, Label, Priority } from './database';

export type DueDateFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'no_date';

export interface BoardFilters {
  search: string;
  priorities: Priority[];
  assigneeIds: string[]; // 'unassigned' allowed
  labelIds: string[];
  dueDate: DueDateFilter;
}

export const DEFAULT_FILTERS: BoardFilters = {
  search: '',
  priorities: [],
  assigneeIds: [],
  labelIds: [],
  dueDate: 'all',
};

export type RealtimeConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'reconnecting'
  | 'disconnected';

export type UndoAction =
  | {
      id: string;
      type: 'delete_card';
      cardId: string;
      cardTitle: string;
      previousColumnId: string;
      previousPosition: number;
      expiresAt: number;
    }
  | {
      id: string;
      type: 'move_card';
      cardId: string;
      cardTitle: string;
      fromColumnId: string;
      fromPosition: number;
      fromStatus: CardStatus;
      toColumnId: string;
      toPosition: number;
      expiresAt: number;
    };

export interface CardDraft {
  title: string;
  description: string;
  priority: Priority;
  status: CardStatus;
  assignee_id: string | null;
  due_date: string | null;
  labels: Label[];
}

export const PRIORITY_CONFIG: Record<
  Priority,
  { label: string; color: string; bg: string; border: string; dot: string; order: number }
> = {
  urgent: {
    label: 'Urgent',
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/30',
    dot: 'bg-rose-500',
    order: 0,
  },
  high: {
    label: 'High',
    color: 'text-orange-600 dark:text-orange-400',
    bg: 'bg-orange-500/15',
    border: 'border-orange-500/30',
    dot: 'bg-orange-500',
    order: 1,
  },
  medium: {
    label: 'Medium',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
    order: 2,
  },
  low: {
    label: 'Low',
    color: 'text-sky-600 dark:text-sky-400',
    bg: 'bg-sky-500/15',
    border: 'border-sky-500/30',
    dot: 'bg-sky-500',
    order: 3,
  },
};

export const STATUS_CONFIG: Record<CardStatus, { label: string; color: string }> = {
  backlog: { label: 'Backlog', color: 'text-slate-400' },
  todo: { label: 'To Do', color: 'text-sky-400' },
  in_progress: { label: 'In Progress', color: 'text-indigo-400' },
  in_review: { label: 'In Review', color: 'text-amber-400' },
  done: { label: 'Done', color: 'text-emerald-400' },
};

export function inferStatusFromColumnTitle(title: string): CardStatus {
  const normalized = title.trim().toLowerCase();
  if (normalized.includes('backlog')) return 'backlog';
  if (normalized.includes('done') || normalized.includes('complete')) return 'done';
  if (normalized.includes('review')) return 'in_review';
  if (normalized.includes('progress') || normalized.includes('doing')) return 'in_progress';
  return 'todo';
}
