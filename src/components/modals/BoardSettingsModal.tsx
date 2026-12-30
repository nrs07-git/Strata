import React, { useEffect, useState } from 'react';
import { Plus, Settings2, Trash2, X } from 'lucide-react';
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
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { Board, Label } from '@/types/database';

interface BoardSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: Board | null;
  canDelete: boolean;
  onSave: (
    boardId: string,
    updates: Partial<Pick<Board, 'title' | 'description' | 'label_presets' | 'strict_wip'>>
  ) => Promise<void>;
  onDelete: (boardId: string) => Promise<void>;
}

const LABEL_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4'];

export function BoardSettingsModal({
  open,
  onOpenChange,
  board,
  canDelete,
  onSave,
  onDelete,
}: BoardSettingsModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [strictWip, setStrictWip] = useState(false);
  const [labels, setLabels] = useState<Label[]>([]);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (board && open) {
      setTitle(board.title);
      setDescription(board.description ?? '');
      setStrictWip(Boolean(board.strict_wip));
      setLabels(Array.isArray(board.label_presets) ? board.label_presets : []);
    }
  }, [board, open]);

  if (!board) return null;

  const handleAddLabel = () => {
    if (!newLabelName.trim()) return;
    setLabels((prev) => [
      ...prev,
      { id: `lbl-${Date.now().toString(36)}`, name: newLabelName.trim(), color: newLabelColor },
    ]);
    setNewLabelName('');
  };

  const handleRemoveLabel = (id: string) => {
    setLabels((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave(board.id, {
        title: title.trim(),
        description: description.trim(),
        strict_wip: strictWip,
        label_presets: labels,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto kanban-scroll">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              Board Settings
            </DialogTitle>
            <DialogDescription>
              Configure board details, label presets, and WIP enforcement.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Board Title</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="What is this board tracking?"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/25 p-3.5">
              <div>
                <p className="text-sm font-medium">Strict WIP Enforcement</p>
                <p className="text-xs text-muted-foreground">
                  Prevent dragging cards into a column that has reached its WIP limit
                </p>
              </div>
              <Switch checked={strictWip} onCheckedChange={setStrictWip} />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Board Label Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                {labels.map((lbl) => (
                  <span
                    key={lbl.id}
                    className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: `${lbl.color}18`,
                      borderColor: `${lbl.color}40`,
                      color: lbl.color,
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: lbl.color }}
                    />
                    {lbl.name}
                    <button
                      type="button"
                      onClick={() => handleRemoveLabel(lbl.id)}
                      className="hover:opacity-75"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Input
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="New label name..."
                  className="h-8 text-xs flex-1"
                />
                <div className="flex items-center gap-1">
                  {LABEL_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewLabelColor(c)}
                      className={cn(
                        'h-4 w-4 rounded-full transition-transform',
                        newLabelColor === c && 'scale-125 ring-2 ring-white'
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={handleAddLabel}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {canDelete && (
              <>
                <Separator />
                <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                  <div>
                    <p className="text-xs font-semibold text-rose-500">Danger Zone</p>
                    <p className="text-[11px] text-muted-foreground">
                      Permanently delete this board and all its columns &amp; cards.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Delete
                  </Button>
                </div>
              </>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !title.trim()}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{board.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This action is irreversible and will permanently delete all columns, cards, and
              activity history on this board.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                await onDelete(board.id);
                setConfirmDelete(false);
                onOpenChange(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Board
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
