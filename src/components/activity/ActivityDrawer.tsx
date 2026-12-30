import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useLiveNow } from '@/hooks/useDeadline';
import type { ActivityLog } from '@/types/database';
import { ActivityItem } from './ActivityItem';

interface ActivityDrawerProps {
  open: boolean;
  onClose: () => void;
  activities: ActivityLog[];
  loading: boolean;
  onRefresh: () => void;
}

export const ActivityDrawer = React.memo(function ActivityDrawer({
  open,
  onClose,
  activities,
  loading,
  onRefresh,
}: ActivityDrawerProps) {
  const now = useLiveNow(30_000);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Mobile backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
          />

          <motion.aside
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.6 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed right-0 top-14 bottom-0 z-40 w-full max-w-[360px] border-l border-border/70 bg-card/90 dark:bg-card/85 backdrop-blur-2xl shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border/60">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Activity History</h2>
                  <p className="text-[11px] text-muted-foreground">
                    Latest 20 automated database events
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={onRefresh}
                  title="Refresh activity"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close drawer">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 kanban-scroll">
              {loading && activities.length === 0 ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-border/40">
                    <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-full" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))
              ) : activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-16 px-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground mb-3">
                    <Activity className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium text-foreground">No activity recorded yet</p>
                  <p className="mt-1 text-xs text-muted-foreground max-w-[240px]">
                    Create, move, or update cards and columns to see live PostgreSQL audit events here.
                  </p>
                </div>
              ) : (
                activities.map((act) => (
                  <ActivityItem key={act.id} activity={act} now={now} />
                ))
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
});
