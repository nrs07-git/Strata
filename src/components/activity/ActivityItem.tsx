import React from 'react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ArrowRightLeft, Edit3, Pencil, PlusCircle, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ActivityAction, ActivityLog } from '@/types/database';
import { UserAvatar } from '../common/UserAvatar';

interface ActivityItemProps {
  activity: ActivityLog;
  now: Date;
}

const ACTION_STYLE: Record<
  ActivityAction,
  { icon: React.ComponentType<{ className?: string }>; bg: string; text: string }
> = {
  created: {
    icon: PlusCircle,
    bg: 'bg-emerald-500/15 border-emerald-500/30',
    text: 'text-emerald-500 dark:text-emerald-400',
  },
  moved: {
    icon: ArrowRightLeft,
    bg: 'bg-indigo-500/15 border-indigo-500/30',
    text: 'text-indigo-500 dark:text-indigo-400',
  },
  updated: {
    icon: Pencil,
    bg: 'bg-amber-500/15 border-amber-500/30',
    text: 'text-amber-500 dark:text-amber-400',
  },
  renamed: {
    icon: Edit3,
    bg: 'bg-sky-500/15 border-sky-500/30',
    text: 'text-sky-500 dark:text-sky-400',
  },
  deleted: {
    icon: Trash2,
    bg: 'bg-rose-500/15 border-rose-500/30',
    text: 'text-rose-500 dark:text-rose-400',
  },
};

function renderActivityMessage(activity: ActivityLog): React.ReactNode {
  const actorName = activity.actor?.username || activity.actor?.email?.split('@')[0] || 'Someone';
  const entityLabel = `"${activity.entity_name}"`;
  const oldData = activity.old_data ?? {};
  const newData = activity.new_data ?? {};

  if (activity.entity_type === 'column') {
    if (activity.action === 'created') {
      return (
        <>
          <span className="font-semibold text-foreground">{actorName}</span> created column{' '}
          <span className="font-medium text-foreground">{entityLabel}</span>
        </>
      );
    }
    if (activity.action === 'deleted') {
      return (
        <>
          <span className="font-semibold text-foreground">{actorName}</span> deleted column{' '}
          <span className="font-medium text-foreground">{entityLabel}</span>
        </>
      );
    }
    if (activity.action === 'renamed') {
      const oldTitle = String(oldData.title ?? '');
      const newTitle = String(newData.title ?? activity.entity_name);
      return (
        <>
          <span className="font-semibold text-foreground">{actorName}</span> renamed column{' '}
          {oldTitle && (
            <>
              <span className="font-medium text-muted-foreground">&ldquo;{oldTitle}&rdquo;</span> to{' '}
            </>
          )}
          <span className="font-medium text-foreground">&ldquo;{newTitle}&rdquo;</span>
        </>
      );
    }
    if (activity.action === 'updated' && newData.field === 'wip_limit') {
      const nextWip = newData.wip_limit === null ? 'Unlimited' : String(newData.wip_limit);
      return (
        <>
          <span className="font-semibold text-foreground">{actorName}</span> set WIP limit of{' '}
          <span className="font-medium text-foreground">{entityLabel}</span> to{' '}
          <span className="font-medium text-foreground">{nextWip}</span>
        </>
      );
    }
  }

  // Card actions
  if (activity.action === 'created') {
    const colTitle = newData.column_title ? String(newData.column_title) : null;
    return (
      <>
        <span className="font-semibold text-foreground">{actorName}</span> created{' '}
        <span className="font-medium text-foreground">{entityLabel}</span>
        {colTitle && (
          <>
            {' '}
            in <span className="font-medium text-foreground">{colTitle}</span>
          </>
        )}
      </>
    );
  }

  if (activity.action === 'deleted') {
    return (
      <>
        <span className="font-semibold text-foreground">{actorName}</span> deleted{' '}
        <span className="font-medium text-foreground">{entityLabel}</span>
      </>
    );
  }

  if (activity.action === 'moved') {
    const fromCol = oldData.column_title ? String(oldData.column_title) : 'previous column';
    const toCol = newData.column_title ? String(newData.column_title) : 'new column';
    return (
      <>
        <span className="font-semibold text-foreground">{actorName}</span> moved{' '}
        <span className="font-medium text-foreground">{entityLabel}</span> from{' '}
        <span className="font-medium text-muted-foreground">{fromCol}</span> to{' '}
        <span className="font-medium text-foreground">{toCol}</span>
      </>
    );
  }

  if (activity.action === 'updated') {
    const field = newData.field ? String(newData.field) : null;
    const readableField =
      field === 'due_date'
        ? 'due date'
        : field === 'assignee'
        ? 'assignee'
        : field;
    return (
      <>
        <span className="font-semibold text-foreground">{actorName}</span> updated{' '}
        {readableField ? (
          <>
            the <span className="font-medium text-foreground">{readableField}</span> of{' '}
          </>
        ) : null}
        <span className="font-medium text-foreground">{entityLabel}</span>
      </>
    );
  }

  return (
    <>
      <span className="font-semibold text-foreground">{actorName}</span> {activity.action}{' '}
      <span className="font-medium text-foreground">{entityLabel}</span>
    </>
  );
}

export const ActivityItem = React.memo(function ActivityItem({
  activity,
  now,
}: ActivityItemProps) {
  const style = ACTION_STYLE[activity.action] ?? ACTION_STYLE.updated;
  const Icon = style.icon;
  const relativeTime = formatDistanceToNow(parseISO(activity.created_at), {
    addSuffix: true,
  });
  // Use `now` prop so relative time refreshes periodically
  void now;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/50 bg-background/40 p-3 transition-colors hover:bg-background/70">
      <div className="relative shrink-0 mt-0.5">
        <UserAvatar profile={activity.actor} size="md" />
        <span
          className={cn(
            'absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border',
            style.bg,
            style.text
          )}
        >
          <Icon className="h-2.5 w-2.5" />
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {renderActivityMessage(activity)}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground/80">{relativeTime}</p>
      </div>
    </div>
  );
});
