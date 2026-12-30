import React, { useMemo, useRef, useState } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Edit2,
  GripVertical,
  MoreHorizontal,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { Card, Column, Profile } from '@/types/database';
import { KanbanCard } from './KanbanCard';
import { WIPIndicator } from './WIPIndicator';

interface KanbanColumnProps {
  column: Column;
  columns?: Column[];
  cards: Card[];
  totalCardCount: number;
  profilesById: Record<string, Profile>;
  columnIndex: number;
  totalColumns: number;
  activeDragCardId: string | null;
  onAddCard: (column: Column) => void;
  onSelectCard: (card: Card) => void;
  onDuplicateCard: (card: Card) => void;
  onDeleteCard: (card: Card) => void;
  onQuickMoveCard?: (card: Card, targetColumnId: string) => void;
  onRenameColumn: (columnId: string, title: string) => Promise<void>;
  onOpenSettings: (column: Column) => void;
  onMoveColumn: (columnId: string, targetIndex: number) => Promise<void>;
  onDeleteColumn: (columnId: string) => Promise<void>;
  isOverlay?: boolean;
}

const VIRTUALIZATION_THRESHOLD = 50;

export const KanbanColumn = React.memo(function KanbanColumn({
  column,
  columns,
  cards,
  totalCardCount,
  profilesById,
  columnIndex,
  totalColumns,
  activeDragCardId,
  onAddCard,
  onSelectCard,
  onDuplicateCard,
  onDeleteCard,
  onQuickMoveCard,
  onRenameColumn,
  onOpenSettings,
  onMoveColumn,
  onDeleteColumn,
  isOverlay = false,
}: KanbanColumnProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(column.title);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    id: column.id,
    data: {
      type: 'column',
      column,
    },
    disabled: isOverlay,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const cardIds = useMemo(() => cards.map((c) => c.id), [cards]);

  const isOverWip = column.wip_limit !== null && totalCardCount > column.wip_limit;
  const shouldVirtualize = cards.length > VIRTUALIZATION_THRESHOLD && !isOverlay;

  const virtualizer = useVirtualizer({
    count: shouldVirtualize ? cards.length : 0,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 136,
    overscan: 8,
  });

  const commitInlineRename = async () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== column.title) {
      await onRenameColumn(column.id, trimmed);
    } else {
      setDraftTitle(column.title);
    }
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          'flex flex-col w-[300px] sm:w-[325px] shrink-0 max-h-full rounded-2xl border transition-[border-color,background-color,box-shadow] duration-200',
          'bg-card/85 dark:bg-[#0f131d]/90',
          isOverWip
            ? 'border-rose-500/50 bg-rose-500/[0.08] dark:bg-rose-950/30 shadow-[0_0_28px_rgba(244,63,94,0.22)]'
            : 'border-border/70 dark:border-white/[0.08] shadow-lg shadow-black/5',
          isOver && !isOverWip && 'border-primary/50 bg-primary/[0.04]',
          isDragging && 'opacity-40 ring-2 ring-primary/40',
          isOverlay && 'shadow-2xl border-primary/50 rotate-[0.75deg]'
        )}
      >
        {/* Column Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-3 border-b border-border/50 dark:border-white/[0.06]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!isOverlay && (
              <button
                type="button"
                {...attributes}
                {...listeners}
                className="touch-none cursor-grab active:cursor-grabbing rounded p-0.5 text-muted-foreground/60 hover:text-foreground hover:bg-accent/60 transition-colors"
                aria-label={`Reorder ${column.title} column`}
              >
                <GripVertical className="h-4 w-4" />
              </button>
            )}

            {editingTitle ? (
              <Input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={commitInlineRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void commitInlineRename();
                  if (e.key === 'Escape') {
                    setDraftTitle(column.title);
                    setEditingTitle(false);
                  }
                }}
                autoFocus
                className="h-7 text-sm font-semibold px-2"
              />
            ) : (
              <h3
                onDoubleClick={() => {
                  setDraftTitle(column.title);
                  setEditingTitle(true);
                }}
                title="Double-click to rename"
                className="text-sm font-semibold text-foreground truncate cursor-pointer"
              >
                {column.title}
              </h3>
            )}

            <WIPIndicator count={totalCardCount} wipLimit={column.wip_limit} />
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onAddCard(column)}
              className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              title="Add card"
              aria-label={`Add card to ${column.title}`}
            >
              <Plus className="h-4 w-4" />
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  aria-label="Column settings"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => onAddCard(column)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add card
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setDraftTitle(column.title);
                    setEditingTitle(true);
                  }}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Rename column
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onOpenSettings(column)}>
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Configure WIP limit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={columnIndex === 0}
                  onClick={() => onMoveColumn(column.id, columnIndex - 1)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Move left
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={columnIndex >= totalColumns - 1}
                  onClick={() => onMoveColumn(column.id, columnIndex + 1)}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  Move right
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-rose-500 focus:text-rose-500 focus:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete column
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* WIP Warning Banner */}
        {isOverWip && (
          <div className="mx-3 mt-2.5 flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            <span>
              WIP limit exceeded ({totalCardCount}/{column.wip_limit})
            </span>
          </div>
        )}

        {/* Vertically Scrollable Card List */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-2.5 py-2.5 kanban-scroll min-h-[120px]"
        >
          <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
            {cards.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 py-8 px-4 text-center">
                <p className="text-xs text-muted-foreground">No cards yet</p>
                <button
                  type="button"
                  onClick={() => onAddCard(column)}
                  className="mt-2 text-xs font-medium text-primary hover:underline"
                >
                  + Add a card
                </button>
              </div>
            ) : shouldVirtualize ? (
              <div
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {virtualizer.getVirtualItems().map((vItem) => {
                  const card = cards[vItem.index];
                  if (!card) return null;
                  return (
                    <div
                      key={card.id}
                      data-index={vItem.index}
                      ref={virtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${vItem.start}px)`,
                        paddingBottom: '10px',
                      }}
                    >
                      <KanbanCard
                        card={card}
                        assignee={card.assignee_id ? profilesById[card.assignee_id] : null}
                        columns={columns}
                        onSelect={onSelectCard}
                        onDuplicate={onDuplicateCard}
                        onDelete={onDeleteCard}
                        onMoveToColumn={onQuickMoveCard}
                      />
                    </div>
                  );
                })}
                {activeDragCardId &&
                  cards.some((c) => c.id === activeDragCardId) &&
                  !virtualizer
                    .getVirtualItems()
                    .some((v) => cards[v.index]?.id === activeDragCardId) && (
                    <div className="sr-only">
                      {(() => {
                        const dragged = cards.find((c) => c.id === activeDragCardId);
                        return dragged ? (
                          <KanbanCard
                            card={dragged}
                            assignee={dragged.assignee_id ? profilesById[dragged.assignee_id] : null}
                            onSelect={onSelectCard}
                            onDuplicate={onDuplicateCard}
                            onDelete={onDeleteCard}
                          />
                        ) : null;
                      })()}
                    </div>
                  )}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {cards.map((card) => (
                  <KanbanCard
                    key={card.id}
                    card={card}
                    assignee={card.assignee_id ? profilesById[card.assignee_id] : null}
                    columns={columns}
                    onSelect={onSelectCard}
                    onDuplicate={onDuplicateCard}
                    onDelete={onDeleteCard}
                    onMoveToColumn={onQuickMoveCard}
                  />
                ))}
              </div>
            )}
          </SortableContext>
        </div>

        {/* Column Footer */}
        <div className="p-2.5 pt-1 border-t border-border/30 dark:border-white/[0.04]">
          <button
            type="button"
            onClick={() => onAddCard(column)}
            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add card
          </button>
        </div>
      </div>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{column.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this column and all {totalCardCount} card
              {totalCardCount === 1 ? '' : 's'} inside it. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void onDeleteColumn(column.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Column
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
});
