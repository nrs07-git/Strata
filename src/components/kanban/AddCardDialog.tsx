import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { cn } from '@/lib/utils';
import type { CardStatus, Column, Label, Priority, WorkspaceMember } from '@/types/database';
import { inferStatusFromColumnTitle, PRIORITY_CONFIG } from '@/types/kanban';
import { UserAvatar } from '../common/UserAvatar';

interface AddCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  column: Column | null;
  members: WorkspaceMember[];
  labelPresets: Label[];
  onCreate: (
    columnId: string,
    input: {
      title: string;
      description?: string;
      priority?: Priority;
      status?: CardStatus;
      assignee_id?: string | null;
      due_date?: string | null;
      labels?: Label[];
    }
  ) => Promise<unknown>;
}

export function AddCardDialog({
  open,
  onOpenChange,
  column,
  members,
  labelPresets,
  onCreate,
}: AddCardDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [assigneeId, setAssigneeId] = useState<string>('unassigned');
  const [dueDate, setDueDate] = useState('');
  const [selectedLabels, setSelectedLabels] = useState<Label[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setDescription('');
      setPriority('medium');
      setAssigneeId('unassigned');
      setDueDate('');
      setSelectedLabels([]);
    }
  }, [open]);

  const toggleLabel = (lbl: Label) => {
    setSelectedLabels((prev) =>
      prev.some((l) => l.id === lbl.id)
        ? prev.filter((l) => l.id !== lbl.id)
        : [...prev, lbl]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!column || !title.trim()) return;

    setSubmitting(true);
    try {
      const dueIso = dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null;
      await onCreate(column.id, {
        title: title.trim(),
        description: description.trim(),
        priority,
        status: inferStatusFromColumnTitle(column.title),
        assignee_id: assigneeId === 'unassigned' ? null : assigneeId,
        due_date: dueIso,
        labels: selectedLabels,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Card</DialogTitle>
          <DialogDescription>
            Adding to <span className="font-medium text-foreground">{column?.title ?? 'Column'}</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Implement OAuth session refresh"
              required
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Description</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add acceptance criteria, links, or notes..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Priority</label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger>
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

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Assignee</label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      <span className="inline-flex items-center gap-2">
                        <UserAvatar profile={m.profile} size="xs" />
                        <span className="truncate max-w-[110px]">
                          {m.profile?.username || m.profile?.email || 'Member'}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Due Date</label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {labelPresets.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Labels</label>
              <div className="flex flex-wrap gap-1.5">
                {labelPresets.map((lbl) => {
                  const selected = selectedLabels.some((s) => s.id === lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleLabel(lbl)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-all',
                        selected
                          ? 'border-primary/60 bg-primary/15 text-foreground'
                          : 'border-border/60 bg-muted/40 text-muted-foreground hover:bg-accent'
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
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !title.trim()}>
              {submitting ? 'Creating...' : 'Create Card'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
