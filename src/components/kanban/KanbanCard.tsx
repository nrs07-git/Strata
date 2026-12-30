import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, Copy, Edit3, MoreHorizontal, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { Card, Column, Profile } from '@/types/database';
import { PRIORITY_CONFIG } from '@/types/kanban';
import { UserAvatar } from '../common/UserAvatar';
import { DeadlineBadge } from './DeadlineBadge';

interface KanbanCardProps {
  card: Card;
  assignee?: Profile | null;
  columns?: Column[];
  onSelect: (card: Card) => void;
  onDuplicate: (card: Card) => void;
  onDelete: (card: Card) => void;
  onMoveToColumn?: (card: Card, targetColumnId: string) => void;
  isOverlay?: boolean;
}

export const KanbanCard = React.memo(function KanbanCard({
  card,
  assignee,
  columns,
  onSelect,
  onDuplicate,
  onDelete,
  onMoveToColumn,
  isOverlay = false,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: 'card',
      card,
    },
    disabled: isOverlay,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    WebkitTouchCallout: 'none',
  };

  const priorityCfg = PRIORITY_CONFIG[card.priority];

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => {
        if (!isDragging) onSelect(card);
      }}
      className={cn(
        'group relative rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] duration-150 select-none cursor-grab active:cursor-grabbing',
        'bg-card dark:bg-[#141824] border-border/70 dark:border-white/[0.08]',
        'hover:border-primary/40 hover:bg-accent/30 dark:hover:bg-[#1a2030] hover:shadow-lg hover:shadow-black/15',
        isDragging && 'opacity-30 ring-2 ring-primary/40 touch-none',
        isOverlay &&
          'rotate-[1.5deg] scale-[1.03] shadow-2xl shadow-black/40 border-primary/50 bg-card dark:bg-[#181d2c] cursor-grabbing'
      )}
    >
      {/* Top Row: Priority + Quick Menu */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
            priorityCfg.bg,
            priorityCfg.border,
            priorityCfg.color
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', priorityCfg.dot)} />
          {priorityCfg.label}
        </span>

        {!isOverlay && (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
                  aria-label="Card options"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => onSelect(card)}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit card
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDuplicate(card)}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </DropdownMenuItem>
                {columns && onMoveToColumn && columns.some((c) => c.id !== card.column_id) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-[11px]">Move to</DropdownMenuLabel>
                    {columns
                      .filter((c) => c.id !== card.column_id)
                      .map((col) => (
                        <DropdownMenuItem
                          key={col.id}
                          onClick={() => onMoveToColumn(card, col.id)}
                        >
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="truncate">{col.title}</span>
                        </DropdownMenuItem>
                      ))}
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => onDelete(card)}
                  className="text-rose-500 focus:text-rose-500 focus:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Labels */}
      {card.labels && card.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {card.labels.slice(0, 4).map((lbl) => (
            <span
              key={lbl.id}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium border"
              style={{
                backgroundColor: `${lbl.color}18`,
                borderColor: `${lbl.color}40`,
                color: lbl.color,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: lbl.color }}
              />
              {lbl.name}
            </span>
          ))}
          {card.labels.length > 4 && (
            <span className="text-[10px] text-muted-foreground px-1">
              +{card.labels.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Title */}
      <h4 className="text-sm font-medium leading-snug text-foreground line-clamp-2">
        {card.title}
      </h4>

      {/* Description snippet */}
      {card.description && (
        <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {card.description}
        </p>
      )}

      {/* Footer: Deadline & Assignee */}
      {(card.due_date || assignee) && (
        <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-border/40">
          <div className="min-w-0">
            <DeadlineBadge dueDate={card.due_date} status={card.status} compact />
          </div>
          {assignee && (
            <div className="flex items-center gap-1.5 ml-auto shrink-0" title={assignee.username}>
              <UserAvatar profile={assignee} size="xs" />
            </div>
          )}
        </div>
      )}
    </div>
  );
});
