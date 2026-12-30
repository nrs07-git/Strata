import React, { useCallback, useMemo, useState } from 'react';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { computeDeadlineInfo, useLiveNow } from '@/hooks/useDeadline';
import type { Card, Column, Profile } from '@/types/database';
import type { BoardFilters } from '@/types/kanban';
import { KanbanCard } from './KanbanCard';
import { KanbanColumn } from './KanbanColumn';

interface KanbanBoardProps {
  columns: Column[];
  cards: Card[];
  profilesById: Record<string, Profile>;
  filters: BoardFilters;
  loading: boolean;
  onAddCard: (column: Column) => void;
  onSelectCard: (card: Card) => void;
  onDuplicateCard: (card: Card) => void;
  onDeleteCard: (card: Card) => void;
  onMoveCard: (cardId: string, targetColumnId: string, targetIndex: number) => Promise<void>;
  onCreateColumn: (title: string) => Promise<void>;
  onRenameColumn: (columnId: string, title: string) => Promise<void>;
  onOpenColumnSettings: (column: Column) => void;
  onMoveColumn: (columnId: string, targetIndex: number) => Promise<void>;
  onDeleteColumn: (columnId: string) => Promise<void>;
  onClearFilters: () => void;
}

interface DragPreviewState {
  cardId: string;
  targetColumnId: string;
  targetIndex: number;
}

export function KanbanBoard({
  columns,
  cards,
  profilesById,
  filters,
  loading,
  onAddCard,
  onSelectCard,
  onDuplicateCard,
  onDeleteCard,
  onMoveCard,
  onCreateColumn,
  onRenameColumn,
  onOpenColumnSettings,
  onMoveColumn,
  onDeleteColumn,
  onClearFilters,
}: KanbanBoardProps) {
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [activeColumn, setActiveColumn] = useState<Column | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreviewState | null>(null);

  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');

  const now = useLiveNow();

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150,
        tolerance: 6,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleQuickMoveCard = useCallback(
    (card: Card, targetColumnId: string) => {
      const targetCardsCount = cards.filter((c) => c.column_id === targetColumnId).length;
      void onMoveCard(card.id, targetColumnId, targetCardsCount);
    },
    [cards, onMoveCard]
  );

  // Total unfiltered counts per column (for accurate WIP limits)
  const totalCountsByColumn = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const col of columns) counts[col.id] = 0;
    for (const card of cards) {
      counts[card.column_id] = (counts[card.column_id] ?? 0) + 1;
    }
    return counts;
  }, [columns, cards]);

  // Apply search & filters
  const hasActiveFilters = useMemo(
    () =>
      filters.search.trim() !== '' ||
      filters.priorities.length > 0 ||
      filters.assigneeIds.length > 0 ||
      filters.labelIds.length > 0 ||
      filters.dueDate !== 'all',
    [filters]
  );

  const filteredCards = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return cards.filter((card) => {
      if (q) {
        const titleMatch = card.title.toLowerCase().includes(q);
        const descMatch = card.description.toLowerCase().includes(q);
        const labelMatch = (card.labels ?? []).some((l) => l.name.toLowerCase().includes(q));
        if (!titleMatch && !descMatch && !labelMatch) return false;
      }

      if (filters.priorities.length > 0 && !filters.priorities.includes(card.priority)) {
        return false;
      }

      if (filters.assigneeIds.length > 0) {
        const matchUnassigned =
          !card.assignee_id && filters.assigneeIds.includes('unassigned');
        const matchUser =
          card.assignee_id && filters.assigneeIds.includes(card.assignee_id);
        if (!matchUnassigned && !matchUser) return false;
      }

      if (filters.labelIds.length > 0) {
        const cardLabelIds = new Set((card.labels ?? []).map((l) => l.id));
        if (!filters.labelIds.some((id) => cardLabelIds.has(id))) return false;
      }

      if (filters.dueDate !== 'all') {
        const info = computeDeadlineInfo(card.due_date, card.status, now);
        if (filters.dueDate === 'no_date' && card.due_date !== null) return false;
        if (filters.dueDate === 'overdue' && info.state !== 'overdue') return false;
        if (filters.dueDate === 'today' && info.state !== 'today') return false;
        if (filters.dueDate === 'upcoming' && info.state !== 'upcoming') return false;
      }

      return true;
    });
  }, [cards, filters, now]);

  // Group cards by column & apply live dragPreview ordering
  const cardsByColumn = useMemo(() => {
    const map: Record<string, Card[]> = {};
    for (const col of columns) map[col.id] = [];

    for (const card of filteredCards) {
      if (dragPreview && card.id === dragPreview.cardId) continue;
      if (map[card.column_id]) {
        map[card.column_id].push(card);
      }
    }

    for (const colId of Object.keys(map)) {
      map[colId].sort((a, b) => a.position - b.position);
    }

    if (dragPreview) {
      const draggedCard = filteredCards.find((c) => c.id === dragPreview.cardId);
      const targetList = map[dragPreview.targetColumnId];
      if (draggedCard && targetList) {
        const clampedIdx = Math.max(0, Math.min(dragPreview.targetIndex, targetList.length));
        targetList.splice(clampedIdx, 0, {
          ...draggedCard,
          column_id: dragPreview.targetColumnId,
        });
      }
    }

    return map;
  }, [columns, filteredCards, dragPreview]);

  const columnIds = useMemo(() => columns.map((c) => c.id), [columns]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.type === 'card') {
      setActiveCard(data.card as Card);
      setActiveColumn(null);
    } else if (data?.type === 'column') {
      setActiveColumn(data.column as Column);
      setActiveCard(null);
    }
  }, []);

  const resolveDropTarget = useCallback(
    (
      overId: string,
      overData: Record<string, unknown> | undefined,
      activeCardId: string,
      isBelowOverCenter: boolean
    ) => {
      if (overData?.type === 'column') {
        const colId = overId;
        const colList = (cardsByColumn[colId] ?? []).filter((c) => c.id !== activeCardId);
        return { targetColumnId: colId, targetIndex: colList.length };
      }

      if (overData?.type === 'card') {
        const overCard = overData.card as Card;
        const colId =
          dragPreview && overCard.id === dragPreview.cardId
            ? dragPreview.targetColumnId
            : overCard.column_id;

        const currentList = cardsByColumn[colId] ?? [];
        const activeIdxInCol = currentList.findIndex((c) => c.id === activeCardId);
        const overIdxInCol = currentList.findIndex((c) => c.id === overCard.id);

        if (activeIdxInCol !== -1 && overIdxInCol !== -1) {
          // Moving within the same column (including live preview): use overIdxInCol directly
          return {
            targetColumnId: colId,
            targetIndex: overIdxInCol,
          };
        }

        const colListWithoutActive = currentList.filter((c) => c.id !== activeCardId);
        const idx = colListWithoutActive.findIndex((c) => c.id === overCard.id);
        const insertAt =
          idx >= 0 ? (isBelowOverCenter ? idx + 1 : idx) : colListWithoutActive.length;

        return {
          targetColumnId: colId,
          targetIndex: insertAt,
        };
      }

      return null;
    },
    [cardsByColumn, dragPreview]
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over || active.data.current?.type !== 'card') return;

      const activeId = String(active.id);
      const overId = String(over.id);
      if (activeId === overId) return;

      const translatedRect = active.rect.current.translated;
      const isBelowOverCenter = Boolean(
        translatedRect &&
          translatedRect.top + translatedRect.height / 2 > over.rect.top + over.rect.height / 2
      );

      const target = resolveDropTarget(overId, over.data.current, activeId, isBelowOverCenter);
      if (!target) return;

      setDragPreview((prev) => {
        if (
          prev &&
          prev.cardId === activeId &&
          prev.targetColumnId === target.targetColumnId &&
          prev.targetIndex === target.targetIndex
        ) {
          return prev;
        }
        return {
          cardId: activeId,
          targetColumnId: target.targetColumnId,
          targetIndex: target.targetIndex,
        };
      });
    },
    [resolveDropTarget]
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      const previewSnapshot = dragPreview;

      setActiveCard(null);
      setActiveColumn(null);
      setDragPreview(null);

      if (!over) return;

      const activeType = active.data.current?.type;

      if (activeType === 'column') {
        const overColId =
          over.data.current?.type === 'column'
            ? String(over.id)
            : over.data.current?.type === 'card'
            ? (over.data.current.card as Card).column_id
            : null;
        if (!overColId || overColId === String(active.id)) return;
        const targetIdx = columns.findIndex((c) => c.id === overColId);
        if (targetIdx >= 0) {
          await onMoveColumn(String(active.id), targetIdx);
        }
        return;
      }

      if (activeType === 'card') {
        const activeCardId = String(active.id);
        const translatedRect = active.rect.current.translated;
        const isBelowOverCenter = Boolean(
          translatedRect &&
            translatedRect.top + translatedRect.height / 2 > over.rect.top + over.rect.height / 2
        );
        const target =
          previewSnapshot && previewSnapshot.cardId === activeCardId
            ? {
                targetColumnId: previewSnapshot.targetColumnId,
                targetIndex: previewSnapshot.targetIndex,
              }
            : resolveDropTarget(String(over.id), over.data.current, activeCardId, isBelowOverCenter);

        if (!target) return;

        // Translate visual index back to unfiltered column index if filters are active
        const unfilteredTargetCards = cards
          .filter((c) => c.column_id === target.targetColumnId && c.id !== activeCardId)
          .sort((a, b) => a.position - b.position);

        let finalIndex = target.targetIndex;
        if (hasActiveFilters) {
          const filteredTargetCards = (cardsByColumn[target.targetColumnId] ?? []).filter(
            (c) => c.id !== activeCardId
          );
          const anchorCard = filteredTargetCards[target.targetIndex];
          if (anchorCard) {
            const realIdx = unfilteredTargetCards.findIndex((c) => c.id === anchorCard.id);
            finalIndex = realIdx >= 0 ? realIdx : unfilteredTargetCards.length;
          } else {
            finalIndex = unfilteredTargetCards.length;
          }
        }

        await onMoveCard(activeCardId, target.targetColumnId, finalIndex);
      }
    },
    [
      dragPreview,
      columns,
      onMoveColumn,
      resolveDropTarget,
      cards,
      hasActiveFilters,
      cardsByColumn,
      onMoveCard,
    ]
  );

  const handleDragCancel = useCallback(() => {
    setActiveCard(null);
    setActiveColumn(null);
    setDragPreview(null);
  }, []);

  const handleCreateColumnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColumnTitle.trim()) return;
    await onCreateColumn(newColumnTitle);
    setNewColumnTitle('');
    setAddingColumn(false);
  };

  if (loading) {
    return (
      <div className="flex gap-5 p-6 overflow-x-auto h-full">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="w-[320px] shrink-0 rounded-2xl border border-border/50 bg-card/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-10 rounded-full" />
            </div>
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
      {hasActiveFilters && filteredCards.length === 0 && cards.length > 0 && (
        <div className="mx-6 mt-4 flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-foreground">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <span>No cards match your current search or filter criteria.</span>
          </div>
          <Button variant="ghost" size="sm" onClick={onClearFilters} className="h-7 text-xs">
            Clear filters
          </Button>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        autoScroll={{
          threshold: { x: 0.2, y: 0.2 },
          acceleration: 14,
        }}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex-1 flex items-start gap-4 sm:gap-5 overflow-x-auto overflow-y-hidden overscroll-x-contain p-4 sm:p-6 kanban-scroll">
          <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
            {columns.map((column, idx) => (
              <KanbanColumn
                key={column.id}
                column={column}
                columns={columns}
                cards={cardsByColumn[column.id] ?? []}
                totalCardCount={totalCountsByColumn[column.id] ?? 0}
                profilesById={profilesById}
                columnIndex={idx}
                totalColumns={columns.length}
                activeDragCardId={activeCard?.id ?? null}
                onAddCard={onAddCard}
                onSelectCard={onSelectCard}
                onDuplicateCard={onDuplicateCard}
                onDeleteCard={onDeleteCard}
                onQuickMoveCard={handleQuickMoveCard}
                onRenameColumn={onRenameColumn}
                onOpenSettings={onOpenColumnSettings}
                onMoveColumn={onMoveColumn}
                onDeleteColumn={onDeleteColumn}
              />
            ))}
          </SortableContext>

          {/* Add Column Control */}
          <div className="w-[280px] shrink-0">
            {addingColumn ? (
              <form
                onSubmit={handleCreateColumnSubmit}
                className="rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl p-3.5 space-y-2.5 shadow-lg"
              >
                <Input
                  value={newColumnTitle}
                  onChange={(e) => setNewColumnTitle(e.target.value)}
                  placeholder="Enter column title..."
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  <Button type="submit" size="sm" disabled={!newColumnTitle.trim()}>
                    Add Column
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setAddingColumn(false);
                      setNewColumnTitle('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingColumn(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border/70 bg-card/25 hover:bg-card/50 hover:border-primary/40 py-3.5 px-4 text-sm font-medium text-muted-foreground hover:text-foreground transition-all"
              >
                <Plus className="h-4 w-4" />
                Add Column
              </button>
            )}
          </div>
        </div>

        <DragOverlay dropAnimation={{ duration: 150, easing: 'ease-out' }}>
          {activeCard ? (
            <div className="w-[300px]">
              <KanbanCard
                card={activeCard}
                assignee={activeCard.assignee_id ? profilesById[activeCard.assignee_id] : null}
                onSelect={() => {}}
                onDuplicate={() => {}}
                onDelete={() => {}}
                isOverlay
              />
            </div>
          ) : activeColumn ? (
            <div className="h-[340px]">
              <KanbanColumn
                column={activeColumn}
                cards={cardsByColumn[activeColumn.id] ?? []}
                totalCardCount={totalCountsByColumn[activeColumn.id] ?? 0}
                profilesById={profilesById}
                columnIndex={0}
                totalColumns={columns.length}
                activeDragCardId={null}
                onAddCard={() => {}}
                onSelectCard={() => {}}
                onDuplicateCard={() => {}}
                onDeleteCard={() => {}}
                onRenameColumn={async () => {}}
                onOpenSettings={() => {}}
                onMoveColumn={async () => {}}
                onDeleteColumn={async () => {}}
                isOverlay
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
