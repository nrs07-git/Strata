import React, { useEffect, useState } from 'react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import {
  Calendar,
  Clock,
  Copy,
  MessageSquare,
  Plus,
  Send,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import type {
  Card,
  CardComment,
  CardStatus,
  Column,
  Label,
  Priority,
  WorkspaceMember,
} from '@/types/database';
import { PRIORITY_CONFIG, STATUS_CONFIG } from '@/types/kanban';
import { UserAvatar } from '../common/UserAvatar';
import { DeadlineBadge } from './DeadlineBadge';

interface CardModalProps {
  card: Card | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: Column[];
  members: WorkspaceMember[];
  labelPresets: Label[];
  comments: CardComment[];
  onLoadComments: (cardId: string) => Promise<void>;
  onAddComment: (cardId: string, content: string) => Promise<void>;
  onDeleteComment: (cardId: string, commentId: string) => Promise<void>;
  onUpdateCard: (
    cardId: string,
    updates: Partial<
      Pick<
        Card,
        'title' | 'description' | 'priority' | 'status' | 'assignee_id' | 'due_date' | 'labels' | 'column_id'
      >
    >
  ) => Promise<void>;
  onMoveToColumn: (cardId: string, targetColumnId: string) => Promise<void>;
  onDuplicateCard: (card: Card) => Promise<void>;
  onDeleteCard: (card: Card) => void;
  onAddLabelPreset?: (label: Label) => Promise<void>;
}

const PRESET_COLORS = [
  '#8b5cf6',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#06b6d4',
];

export function CardModal({
  card,
  open,
  onOpenChange,
  columns,
  members,
  labelPresets,
  comments,
  onLoadComments,
  onAddComment,
  onDeleteComment,
  onUpdateCard,
  onMoveToColumn,
  onDuplicateCard,
  onDeleteCard,
  onAddLabelPreset,
}: CardModalProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(PRESET_COLORS[0]);
  const [showNewLabel, setShowNewLabel] = useState(false);

  useEffect(() => {
    if (card && open) {
      setTitle(card.title);
      setDescription(card.description);
      void onLoadComments(card.id);
    }
  }, [card, open, onLoadComments]);

  if (!card) return null;

  const dueDateInputValue = card.due_date
    ? format(parseISO(card.due_date), 'yyyy-MM-dd')
    : '';

  const handleSaveTitle = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== card.title) {
      void onUpdateCard(card.id, { title: trimmed });
    } else {
      setTitle(card.title);
    }
  };

  const handleSaveDescription = () => {
    if (description !== card.description) {
      void onUpdateCard(card.id, { description });
    }
  };

  const toggleLabel = (lbl: Label) => {
    const current = card.labels ?? [];
    const exists = current.some((l) => l.id === lbl.id);
    const next = exists ? current.filter((l) => l.id !== lbl.id) : [...current, lbl];
    void onUpdateCard(card.id, { labels: next });
  };

  const handleCreateCustomLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabelName.trim();
    if (!trimmed) return;
    const customLabel: Label = {
      id: `lbl-${Date.now().toString(36)}`,
      name: trimmed,
      color: newLabelColor,
    };
    const next = [...(card.labels ?? []), customLabel];
    await onUpdateCard(card.id, { labels: next });
    if (onAddLabelPreset) {
      await onAddLabelPreset(customLabel);
    }
    setNewLabelName('');
    setShowNewLabel(false);
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      await onAddComment(card.id, commentText);
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  const allAvailableLabels = [
    ...labelPresets,
    ...(card.labels ?? []).filter((cl) => !labelPresets.some((p) => p.id === cl.id)),
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto kanban-scroll p-0 gap-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/60 pr-12">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                CARD-{card.id.slice(0, 6)}
              </span>
              <DeadlineBadge dueDate={card.due_date} status={card.status} />
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => void onDuplicateCard(card)}
              >
                <Copy className="h-3.5 w-3.5 mr-1" />
                Duplicate
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-rose-500 hover:text-rose-500 hover:bg-rose-500/10"
                onClick={() => {
                  onDeleteCard(card);
                  onOpenChange(false);
                }}
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                Delete
              </Button>
            </div>
          </div>

          <DialogTitle className="sr-only">{card.title}</DialogTitle>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            className="text-lg font-semibold border-transparent bg-transparent px-1.5 -mx-1.5 h-auto py-1 focus-visible:border-input focus-visible:bg-background/60"
          />
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_250px] divide-y md:divide-y-0 md:divide-x divide-border/60">
          {/* Left Main Content: Description + Comments */}
          <div className="p-6 space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleSaveDescription}
                placeholder="Add detailed context, checklist, or links..."
                rows={5}
                className="resize-y bg-background/40 leading-relaxed"
              />
            </div>

            <Separator />

            {/* Comments */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <MessageSquare className="h-3.5 w-3.5" />
                Comments ({comments.length})
              </div>

              <div className="space-y-3 max-h-56 overflow-y-auto kanban-scroll pr-1">
                {comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">
                    No comments yet. Start a discussion with your team.
                  </p>
                ) : (
                  comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="group flex items-start gap-2.5 rounded-xl border border-border/50 bg-muted/25 p-3"
                    >
                      <UserAvatar profile={comment.author} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {comment.author?.username || 'Member'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-muted-foreground">
                              {formatDistanceToNow(parseISO(comment.created_at), { addSuffix: true })}
                            </span>
                            {comment.user_id === user?.id && (
                              <button
                                type="button"
                                onClick={() => void onDeleteComment(card.id, comment.id)}
                                className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-muted-foreground hover:text-rose-500 transition-opacity"
                                title="Delete comment"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handlePostComment} className="flex gap-2">
                <Input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm" disabled={postingComment || !commentText.trim()}>
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          </div>

          {/* Right Sidebar: Metadata */}
          <div className="p-5 space-y-4 bg-muted/15">
            {/* Column */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Column</label>
              <Select
                value={card.column_id}
                onValueChange={(colId) => {
                  if (colId !== card.column_id) {
                    void onMoveToColumn(card.id, colId);
                  }
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((col) => (
                    <SelectItem key={col.id} value={col.id}>
                      {col.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Progress Status</label>
              <Select
                value={card.status}
                onValueChange={(val) =>
                  void onUpdateCard(card.id, { status: val as CardStatus })
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(STATUS_CONFIG) as CardStatus[]).map((st) => (
                    <SelectItem key={st} value={st}>
                      <span className={STATUS_CONFIG[st].color}>
                        {STATUS_CONFIG[st].label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Priority */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Priority</label>
              <Select
                value={card.priority}
                onValueChange={(val) =>
                  void onUpdateCard(card.id, { priority: val as Priority })
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['low', 'medium', 'high', 'urgent'] as Priority[]).map((p) => (
                    <SelectItem key={p} value={p}>
                      <span className="inline-flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full', PRIORITY_CONFIG[p].dot)} />
                        {PRIORITY_CONFIG[p].label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Assignee */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Assignee</label>
              <Select
                value={card.assignee_id ?? 'unassigned'}
                onValueChange={(val) =>
                  void onUpdateCard(card.id, {
                    assignee_id: val === 'unassigned' ? null : val,
                  })
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      <span className="inline-flex items-center gap-2">
                        <UserAvatar profile={m.profile} size="xs" />
                        <span>{m.profile?.username || m.profile?.email || 'Member'}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Due Date */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Due Date
                </label>
                {card.due_date && (
                  <button
                    type="button"
                    onClick={() => void onUpdateCard(card.id, { due_date: null })}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>
              <Input
                type="date"
                value={dueDateInputValue}
                onChange={(e) => {
                  const val = e.target.value;
                  const iso = val ? new Date(`${val}T12:00:00`).toISOString() : null;
                  void onUpdateCard(card.id, { due_date: iso });
                }}
                className="h-8 text-xs"
              />
            </div>

            {/* Labels */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Tag className="h-3 w-3" />
                  Labels
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewLabel((s) => !s)}
                  className="text-[11px] font-medium text-primary hover:underline flex items-center gap-0.5"
                >
                  <Plus className="h-3 w-3" />
                  New
                </button>
              </div>

              {showNewLabel && (
                <form
                  onSubmit={handleCreateCustomLabel}
                  className="rounded-xl border border-border/70 bg-background/60 p-2.5 space-y-2"
                >
                  <Input
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="Label name..."
                    className="h-7 text-xs"
                    autoFocus
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1">
                      {PRESET_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setNewLabelColor(color)}
                          className={cn(
                            'h-4 w-4 rounded-full transition-transform',
                            newLabelColor === color && 'scale-125 ring-2 ring-white'
                          )}
                          style={{ backgroundColor: color }}
                          aria-label={`Color ${color}`}
                        />
                      ))}
                    </div>
                    <Button type="submit" size="sm" className="h-6 px-2 text-[11px]">
                      Add
                    </Button>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap gap-1.5">
                {allAvailableLabels.map((lbl) => {
                  const active = (card.labels ?? []).some((l) => l.id === lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleLabel(lbl)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-all',
                        active
                          ? 'opacity-100 ring-1 ring-primary/40'
                          : 'opacity-55 hover:opacity-90 border-border/60 bg-background/40'
                      )}
                      style={
                        active
                          ? {
                              backgroundColor: `${lbl.color}20`,
                              borderColor: `${lbl.color}55`,
                              color: lbl.color,
                            }
                          : undefined
                      }
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: lbl.color }}
                      />
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <Separator />

            {/* Timestamps */}
            <div className="space-y-1.5 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                <span>
                  Created {formatDistanceToNow(parseISO(card.created_at), { addSuffix: true })}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                <span>
                  Updated {formatDistanceToNow(parseISO(card.updated_at), { addSuffix: true })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
