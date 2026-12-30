import React from 'react';
import { Calendar, Filter, RotateCcw, Tag, User, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { Label, Priority, WorkspaceMember } from '@/types/database';
import {
  DEFAULT_FILTERS,
  PRIORITY_CONFIG,
  type BoardFilters,
  type DueDateFilter,
} from '@/types/kanban';
import { UserAvatar } from './UserAvatar';

export interface FilterPanelProps {
  filters: BoardFilters;
  onChange: (next: BoardFilters) => void;
  members: WorkspaceMember[];
  labelPresets: Label[];
}

const DUE_DATE_OPTIONS: { value: DueDateFilter; label: string }[] = [
  { value: 'all', label: 'Any date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'no_date', label: 'No due date' },
];

export function getActiveFilterCount(filters: BoardFilters): number {
  return (
    filters.priorities.length +
    filters.assigneeIds.length +
    filters.labelIds.length +
    (filters.dueDate !== 'all' ? 1 : 0)
  );
}

export const FilterPanel = React.memo(function FilterPanel({
  filters,
  onChange,
  members,
  labelPresets,
}: FilterPanelProps) {
  const activeCount = getActiveFilterCount(filters);

  const togglePriority = (p: Priority) => {
    const exists = filters.priorities.includes(p);
    onChange({
      ...filters,
      priorities: exists
        ? filters.priorities.filter((x) => x !== p)
        : [...filters.priorities, p],
    });
  };

  const toggleAssignee = (id: string) => {
    const exists = filters.assigneeIds.includes(id);
    onChange({
      ...filters,
      assigneeIds: exists
        ? filters.assigneeIds.filter((x) => x !== id)
        : [...filters.assigneeIds, id],
    });
  };

  const toggleLabel = (id: string) => {
    const exists = filters.labelIds.includes(id);
    onChange({
      ...filters,
      labelIds: exists
        ? filters.labelIds.filter((x) => x !== id)
        : [...filters.labelIds, id],
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Filter Results
        </h4>
        {activeCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={() => onChange({ ...DEFAULT_FILTERS, search: filters.search })}
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Reset
          </Button>
        )}
      </div>

      {/* Priority */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <AlertCircle className="h-3.5 w-3.5" />
          Priority
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => {
            const cfg = PRIORITY_CONFIG[p];
            const active = filters.priorities.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => togglePriority(p)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all',
                  active
                    ? `${cfg.bg} ${cfg.border} ${cfg.color}`
                    : 'border-border/60 bg-background/40 text-muted-foreground hover:bg-accent'
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                {cfg.label}
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* Due Date */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          Due Date
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {DUE_DATE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ ...filters, dueDate: opt.value })}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-all',
                filters.dueDate === opt.value
                  ? 'border-primary/50 bg-primary/15 text-primary'
                  : 'border-border/60 bg-background/40 text-muted-foreground hover:bg-accent'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <Separator />

      {/* Assignee */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <User className="h-3.5 w-3.5" />
          Assignee
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => toggleAssignee('unassigned')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all',
              filters.assigneeIds.includes('unassigned')
                ? 'border-primary/50 bg-primary/15 text-primary'
                : 'border-border/60 bg-background/40 text-muted-foreground hover:bg-accent'
            )}
          >
            Unassigned
          </button>
          {members.map((m) => {
            const active = filters.assigneeIds.includes(m.user_id);
            return (
              <button
                key={m.user_id}
                type="button"
                onClick={() => toggleAssignee(m.user_id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition-all',
                  active
                    ? 'border-primary/50 bg-primary/15 text-primary'
                    : 'border-border/60 bg-background/40 text-muted-foreground hover:bg-accent'
                )}
              >
                <UserAvatar profile={m.profile} size="xs" />
                <span className="max-w-[90px] truncate">
                  {m.profile?.username || m.profile?.email || 'Member'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {labelPresets.length > 0 && (
        <>
          <Separator />
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Tag className="h-3.5 w-3.5" />
              Labels
            </div>
            <div className="flex flex-wrap gap-1.5">
              {labelPresets.map((lbl) => {
                const active = filters.labelIds.includes(lbl.id);
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() => toggleLabel(lbl.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all',
                      active
                        ? 'border-primary/60 bg-primary/15 text-foreground'
                        : 'border-border/60 bg-background/40 text-muted-foreground hover:bg-accent'
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: lbl.color }}
                    />
                    {lbl.name}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

export const FilterMenu = React.memo(function FilterMenu(props: FilterPanelProps) {
  const activeCount = getActiveFilterCount(props.filters);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="glass"
          size="sm"
          className={cn(
            'relative h-7 w-7 p-0 sm:h-8 sm:w-auto sm:gap-1.5 sm:px-2.5 text-xs shrink-0',
            activeCount > 0 && 'border-primary/50 bg-primary/15 text-primary'
          )}
          aria-label="Filter cards"
        >
          <Filter className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Filter</span>
          {activeCount > 0 && (
            <span className="absolute -top-1 -right-1 sm:static sm:ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4 max-h-[80vh] overflow-y-auto kanban-scroll">
        <FilterPanel {...props} />
      </PopoverContent>
    </Popover>
  );
});
