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

interface CreateEntityModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'workspace' | 'board';
  onSubmit: (name: string, description: string) => Promise<void>;
}

export function CreateEntityModal({
  open,
  onOpenChange,
  mode,
  onSubmit,
}: CreateEntityModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit(name.trim(), description.trim());
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === 'workspace' ? 'Create New Workspace' : 'Create New Board'}
          </DialogTitle>
          <DialogDescription>
            {mode === 'workspace'
              ? 'Workspaces keep teams, boards, and members organized separately.'
              : 'New boards start with Backlog, To Do, In Progress, In Review, and Done columns.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              {mode === 'workspace' ? 'Workspace Name' : 'Board Title'}
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                mode === 'workspace' ? 'e.g. Acme Engineering' : 'e.g. Q3 Launch Sprint'
              }
              required
              autoFocus
            />
          </div>

          {mode === 'board' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Description (optional)
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief goal for this board..."
                rows={2}
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving ? 'Creating...' : mode === 'workspace' ? 'Create Workspace' : 'Create Board'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
