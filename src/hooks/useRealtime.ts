import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Board, Card, CardComment, Column, WorkspaceMember } from '@/types/database';
import type { RealtimeConnectionStatus } from '@/types/kanban';

interface UseRealtimeOptions {
  boardId: string | null;
  workspaceId: string | null;
  onCardEvent: (payload: RealtimePostgresChangesPayload<Card>) => void;
  onColumnEvent: (payload: RealtimePostgresChangesPayload<Column>) => void;
  onBoardEvent: (payload: RealtimePostgresChangesPayload<Board>) => void;
  onCommentEvent: (payload: RealtimePostgresChangesPayload<CardComment>) => void;
  onMemberEvent: (payload: RealtimePostgresChangesPayload<WorkspaceMember>) => void;
  onResync: () => void;
}

export function useRealtime({
  boardId,
  workspaceId,
  onCardEvent,
  onColumnEvent,
  onBoardEvent,
  onCommentEvent,
  onMemberEvent,
  onResync,
}: UseRealtimeOptions) {
  const [status, setStatus] = useState<RealtimeConnectionStatus>('connecting');
  const [reconnectTick, setReconnectTick] = useState(0);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const wasDisconnectedRef = useRef(false);

  const handlersRef = useRef({
    onCardEvent,
    onColumnEvent,
    onBoardEvent,
    onCommentEvent,
    onMemberEvent,
    onResync,
  });

  useEffect(() => {
    handlersRef.current = {
      onCardEvent,
      onColumnEvent,
      onBoardEvent,
      onCommentEvent,
      onMemberEvent,
      onResync,
    };
  }, [onCardEvent, onColumnEvent, onBoardEvent, onCommentEvent, onMemberEvent, onResync]);

  const reconnect = useCallback(() => {
    setStatus('reconnecting');
    setReconnectTick((n) => n + 1);
  }, []);

  useEffect(() => {
    const handleOffline = () => {
      wasDisconnectedRef.current = true;
      setStatus('disconnected');
    };
    const handleOnline = () => {
      setStatus('reconnecting');
      setReconnectTick((n) => n + 1);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (!boardId || !workspaceId) {
      setStatus('disconnected');
      return;
    }

    if (!navigator.onLine) {
      wasDisconnectedRef.current = true;
      setStatus('disconnected');
      return;
    }

    setStatus((prev) => (prev === 'reconnecting' ? 'reconnecting' : 'connecting'));

    const channel = supabase
      .channel(`kanban-board:${boardId}:${reconnectTick}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cards', filter: `board_id=eq.${boardId}` },
        (payload) => handlersRef.current.onCardEvent(payload as RealtimePostgresChangesPayload<Card>)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'columns', filter: `board_id=eq.${boardId}` },
        (payload) => handlersRef.current.onColumnEvent(payload as RealtimePostgresChangesPayload<Column>)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'boards', filter: `id=eq.${boardId}` },
        (payload) => handlersRef.current.onBoardEvent(payload as RealtimePostgresChangesPayload<Board>)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'card_comments', filter: `board_id=eq.${boardId}` },
        (payload) =>
          handlersRef.current.onCommentEvent(payload as RealtimePostgresChangesPayload<CardComment>)
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'workspace_members',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) =>
          handlersRef.current.onMemberEvent(payload as RealtimePostgresChangesPayload<WorkspaceMember>)
      )
      .subscribe((subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          setStatus('connected');
          if (wasDisconnectedRef.current) {
            wasDisconnectedRef.current = false;
            handlersRef.current.onResync();
          }
        } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
          wasDisconnectedRef.current = true;
          setStatus('reconnecting');
        } else if (subStatus === 'CLOSED') {
          setStatus('disconnected');
        }
      });

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
    };
  }, [boardId, workspaceId, reconnectTick]);

  return {
    connectionStatus: status,
    reconnect,
  };
}
