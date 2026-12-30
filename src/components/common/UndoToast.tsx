import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRightLeft, RotateCcw, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UNDO_DURATION_MS } from '@/hooks/useUndo';
import type { UndoAction } from '@/types/kanban';

interface UndoToastItemProps {
  action: UndoAction;
  onUndo: (id: string) => void;
  onDismiss: (id: string) => void;
}

function UndoToastItem({ action, onUndo, onDismiss }: UndoToastItemProps) {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, action.expiresAt - Date.now())
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRemainingMs(Math.max(0, action.expiresAt - Date.now()));
    }, 100);
    return () => window.clearInterval(interval);
  }, [action.expiresAt]);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / UNDO_DURATION_MS) * 100));

  const isDelete = action.type === 'delete_card';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.95 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="relative overflow-hidden rounded-2xl border border-white/15 bg-card/90 backdrop-blur-2xl shadow-2xl min-w-[320px] max-w-md"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={
              isDelete
                ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400'
                : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400'
            }
          >
            {isDelete ? <Trash2 className="h-4 w-4" /> : <ArrowRightLeft className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground truncate">
              {isDelete ? `Deleted "${action.cardTitle}"` : `Moved "${action.cardTitle}"`}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {isDelete ? `Removing permanently in ${secondsLeft}s` : `Undo available for ${secondsLeft}s`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            variant="default"
            onClick={() => onUndo(action.id)}
            className="h-7 px-2.5 text-xs gap-1"
          >
            <RotateCcw className="h-3 w-3" />
            Undo ({secondsLeft}s)
          </Button>
          <button
            type="button"
            onClick={() => onDismiss(action.id)}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live 6-second countdown progress bar */}
      <div className="h-0.5 w-full bg-white/5">
        <div
          className={
            isDelete
              ? 'h-full bg-rose-500 transition-[width] duration-100 ease-linear'
              : 'h-full bg-indigo-500 transition-[width] duration-100 ease-linear'
          }
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </motion.div>
  );
}

interface UndoToastProps {
  actions: UndoAction[];
  onUndo: (id: string) => void;
  onDismiss: (id: string) => void;
}

export const UndoToast = React.memo(function UndoToast({
  actions,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  if (actions.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col-reverse items-center gap-2 pointer-events-none px-4 w-full max-w-lg">
      <AnimatePresence mode="popLayout">
        {actions.map((action) => (
          <div key={action.id} className="pointer-events-auto">
            <UndoToastItem action={action} onUndo={onUndo} onDismiss={onDismiss} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
});
