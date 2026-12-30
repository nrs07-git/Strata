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
import { Switch } from '@/components/ui/switch';
import type { Column } from '@/types/database';

interface ColumnSettingsProps {
  column: Column | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (columnId: string, updates: { title: string; wip_limit: number | null }) => Promise<void>;
}

export function ColumnSettings({
  column,
  open,
  onOpenChange,
  onSave,
}: ColumnSettingsProps) {
  const [title, setTitle] = useState('');
  const [hasWipLimit, setHasWipLimit] = useState(false);
  const [wipValue, setWipValue] = useState('5');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (column) {
      setTitle(column.title);
      setHasWipLimit(column.wip_limit !== null);
      setWipValue(column.wip_limit !== null ? String(column.wip_limit) : '5');
    }
  }, [column]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!column || !title.trim()) return;

    const parsedWip = hasWipLimit ? Math.max(1, parseInt(wipValue, 10) || 1) : null;
    setSaving(true);
    try {
      await onSave(column.id, {
        title: title.trim(),
        wip_limit: parsedWip,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Column Settings</DialogTitle>
          <DialogDescription>
            Customize this column&apos;s title and Work-In-Progress (WIP) limit.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Column Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. In Progress"
              required
              autoFocus
            />
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">WIP Limit</p>
                <p className="text-xs text-muted-foreground">
                  Highlight column with a warning when cards exceed limit
                </p>
              </div>
              <Switch checked={hasWipLimit} onCheckedChange={setHasWipLimit} />
            </div>

            {hasWipLimit && (
              <div className="flex items-center gap-3 pt-1">
                <label className="text-xs text-muted-foreground whitespace-nowrap">
                  Maximum cards:
                </label>
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={wipValue}
                  onChange={(e) => setWipValue(e.target.value)}
                  className="h-8 w-24"
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !title.trim()}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
