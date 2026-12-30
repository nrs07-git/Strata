import React from 'react';
import { AlertCircle, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { useDeadline } from '@/hooks/useDeadline';
import { cn } from '@/lib/utils';
import type { CardStatus } from '@/types/database';

interface DeadlineBadgeProps {
  dueDate: string | null;
  status: CardStatus;
  compact?: boolean;
}

export const DeadlineBadge = React.memo(function DeadlineBadge({
  dueDate,
  status,
  compact = false,
}: DeadlineBadgeProps) {
  const info = useDeadline(dueDate, status);

  if (info.state === 'none') return null;

  if (info.state === 'done') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
        title={`Completed (Due ${info.formattedDate})`}
      >
        <CheckCircle2 className="h-3 w-3" />
        <span>{info.formattedDate}</span>
      </span>
    );
  }

  if (info.state === 'overdue') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.3)]"
        title={`Overdue (Was due ${info.formattedDate})`}
      >
        <AlertCircle className="h-3 w-3 shrink-0" />
        <span>{compact ? 'Overdue' : `Overdue · ${info.formattedDate}`}</span>
      </span>
    );
  }

  if (info.state === 'today') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-orange-600 dark:text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
        title={`Due today (${info.formattedDate})`}
      >
        <Clock className="h-3 w-3 shrink-0" />
        <span>Due Today</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground'
      )}
      title={`Due ${info.formattedDate}`}
    >
      <Calendar className="h-3 w-3 shrink-0" />
      <span>{info.formattedDate}</span>
    </span>
  );
});
