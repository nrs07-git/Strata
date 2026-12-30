import { useCallback, useEffect, useRef, useState } from 'react';
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase';
import type { Card, CardStatus } from '@/types/database';
import type { UndoAction } from '@/types/kanban';

export const UNDO_DURATION_MS = 6000;

interface UseUndoOptions {
  accessToken?: string | null;
  onCommitDelete: (cardId: string) => Promise<void>;
  onRestoreMove: (action: Extract<UndoAction, { type: 'move_card' }>) => Promise<void>;
}

export function useUndo({ accessToken, onCommitDelete, onRestoreMove }: UseUndoOptions) {
  const [undoQueue, setUndoQueue] = useState<UndoAction[]>([]);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(() => new Set());

  const pendingDeleteIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, number>>(new Map());
  const pendingDeleteActionsRef = useRef<Map<string, Extract<UndoAction, { type: 'delete_card' }>>>(
    new Map()
  );
  const accessTokenRef = useRef<string | null | undefined>(accessToken);
  const onCommitDeleteRef = useRef(onCommitDelete);

  useEffect(() => {
    accessTokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    onCommitDeleteRef.current = onCommitDelete;
  }, [onCommitDelete]);

  const removeUndoItem = useCallback((actionId: string) => {
    const timer = timersRef.current.get(actionId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(actionId);
    }
    setUndoQueue((prev) => prev.filter((item) => item.id !== actionId));
  }, []);

  const commitDeleteNow = useCallback(
    async (cardId: string, actionId: string) => {
      pendingDeleteActionsRef.current.delete(actionId);
      removeUndoItem(actionId);
      try {
        await onCommitDeleteRef.current(cardId);
      } finally {
        const next = new Set(pendingDeleteIdsRef.current);
        next.delete(cardId);
        pendingDeleteIdsRef.current = next;
        setPendingDeleteIds(next);
      }
    },
    [removeUndoItem]
  );

  const scheduleCardDelete = useCallback(
    (card: Card) => {
      const actionId = `del-${card.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const expiresAt = Date.now() + UNDO_DURATION_MS;

      const action: Extract<UndoAction, { type: 'delete_card' }> = {
        id: actionId,
        type: 'delete_card',
        cardId: card.id,
        cardTitle: card.title,
        previousColumnId: card.column_id,
        previousPosition: card.position,
        expiresAt,
      };

      const nextPending = new Set(pendingDeleteIdsRef.current);
      nextPending.add(card.id);
      pendingDeleteIdsRef.current = nextPending;
      setPendingDeleteIds(nextPending);

      pendingDeleteActionsRef.current.set(actionId, action);
      setUndoQueue((prev) => [action, ...prev].slice(0, 4));

      const timerId = window.setTimeout(() => {
        void commitDeleteNow(card.id, actionId);
      }, UNDO_DURATION_MS);

      timersRef.current.set(actionId, timerId);
      return actionId;
    },
    [commitDeleteNow]
  );

  const recordCardMove = useCallback(
    (params: {
      cardId: string;
      cardTitle: string;
      fromColumnId: string;
      fromPosition: number;
      fromStatus: CardStatus;
      toColumnId: string;
      toPosition: number;
    }) => {
      const actionId = `move-${params.cardId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const expiresAt = Date.now() + UNDO_DURATION_MS;

      const action: Extract<UndoAction, { type: 'move_card' }> = {
        id: actionId,
        type: 'move_card',
        ...params,
        expiresAt,
      };

      setUndoQueue((prev) => [action, ...prev].slice(0, 4));

      const timerId = window.setTimeout(() => {
        removeUndoItem(actionId);
      }, UNDO_DURATION_MS);

      timersRef.current.set(actionId, timerId);
      return actionId;
    },
    [removeUndoItem]
  );

  const handleUndo = useCallback(
    async (actionId: string) => {
      const action = undoQueue.find((item) => item.id === actionId);
      if (!action) return;

      removeUndoItem(actionId);

      if (action.type === 'delete_card') {
        pendingDeleteActionsRef.current.delete(actionId);
        const nextPending = new Set(pendingDeleteIdsRef.current);
        nextPending.delete(action.cardId);
        pendingDeleteIdsRef.current = nextPending;
        setPendingDeleteIds(nextPending);
        return;
      }

      if (action.type === 'move_card') {
        await onRestoreMove(action);
      }
    },
    [undoQueue, removeUndoItem, onRestoreMove]
  );

  const dismissUndo = useCallback(
    (actionId: string) => {
      const pendingDel = pendingDeleteActionsRef.current.get(actionId);
      if (pendingDel) {
        void commitDeleteNow(pendingDel.cardId, actionId);
        return;
      }
      removeUndoItem(actionId);
    },
    [commitDeleteNow, removeUndoItem]
  );

  const flushPendingDeletes = useCallback(() => {
    const entries = Array.from(pendingDeleteActionsRef.current.entries());
    for (const [actionId, action] of entries) {
      void commitDeleteNow(action.cardId, actionId);
    }
  }, [commitDeleteNow]);

  // Flush pending deletions safely if the user closes the tab or navigates away
  useEffect(() => {
    const handlePageHide = () => {
      const entries = Array.from(pendingDeleteActionsRef.current.values());
      if (entries.length === 0 || !supabaseUrl || !supabaseAnonKey) return;

      const token = accessTokenRef.current;
      for (const action of entries) {
        try {
          void fetch(`${supabaseUrl}/rest/v1/cards?id=eq.${encodeURIComponent(action.cardId)}`, {
            method: 'DELETE',
            keepalive: true,
            headers: {
              apikey: supabaseAnonKey,
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
        } catch {
          // Best-effort keepalive flush
        }
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  // Cleanup all timers & flush pending deletes on unmount
  useEffect(() => {
    const timers = timersRef.current;
    const pendingDeletes = pendingDeleteActionsRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();

      const entries = Array.from(pendingDeletes.values());
      for (const action of entries) {
        void onCommitDeleteRef.current(action.cardId);
      }
      pendingDeletes.clear();
    };
  }, []);

  return {
    undoQueue,
    pendingDeleteIds,
    pendingDeleteIdsRef,
    scheduleCardDelete,
    recordCardMove,
    handleUndo,
    dismissUndo,
    flushPendingDeletes,
  };
}
