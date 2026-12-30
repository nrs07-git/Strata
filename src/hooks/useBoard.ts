import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { computeInsertPosition, getErrorMessage } from '@/lib/utils';
import type {
  Board,
  Card,
  CardComment,
  CardStatus,
  Column,
  Label,
  Priority,
  Profile,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceRole,
} from '@/types/database';
import { inferStatusFromColumnTitle } from '@/types/kanban';
import { useRealtime } from './useRealtime';
import { useUndo } from './useUndo';

const LAST_WORKSPACE_KEY = 'strata-last-workspace';
const LAST_BOARD_KEY = 'strata-last-board';

export function useBoard() {
  const { user, session } = useAuth();

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [pendingUserInvites, setPendingUserInvites] = useState<
    Array<WorkspaceInvitation & { workspace_name?: string }>
  >([]);

  const [boards, setBoards] = useState<Board[]>([]);
  const [currentBoardId, setCurrentBoardId] = useState<string | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [cardsById, setCardsById] = useState<Record<string, Card>>({});
  const [commentsByCardId, setCommentsByCardId] = useState<Record<string, CardComment[]>>({});

  const [bootstrapping, setBootstrapping] = useState(true);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inFlightCardsRef = useRef<Set<string>>(new Set());
  const inFlightColumnsRef = useRef<Set<string>>(new Set());
  const cardsByIdRef = useRef<Record<string, Card>>({});
  const columnsRef = useRef<Column[]>([]);

  useEffect(() => {
    cardsByIdRef.current = cardsById;
  }, [cardsById]);

  useEffect(() => {
    columnsRef.current = columns;
  }, [columns]);

  // Commit permanent delete to Supabase when 6s undo window expires
  const commitDeleteCard = useCallback(async (cardId: string) => {
    const { error: delError } = await supabase.from('cards').delete().eq('id', cardId);
    if (delError) {
      toast.error('Failed to permanently delete card', { description: delError.message });
    } else {
      setCardsById((prev) => {
        if (!prev[cardId]) return prev;
        const next = { ...prev };
        delete next[cardId];
        return next;
      });
    }
  }, []);

  // Restore card position when Drag-and-Drop Undo is clicked
  const restoreCardMove = useCallback(
    async (action: {
      cardId: string;
      fromColumnId: string;
      fromPosition: number;
      fromStatus: CardStatus;
    }) => {
      const existing = cardsByIdRef.current[action.cardId];
      if (!existing) return;

      const snapshot = { ...existing };
      const restored: Card = {
        ...existing,
        column_id: action.fromColumnId,
        position: action.fromPosition,
        status: action.fromStatus,
        updated_at: new Date().toISOString(),
      };

      inFlightCardsRef.current.add(action.cardId);
      setCardsById((prev) => ({ ...prev, [action.cardId]: restored }));

      const { data, error: updateError } = await supabase
        .from('cards')
        .update({
          column_id: action.fromColumnId,
          position: action.fromPosition,
          status: action.fromStatus,
        })
        .eq('id', action.cardId)
        .select('*')
        .single();

      inFlightCardsRef.current.delete(action.cardId);

      if (updateError) {
        setCardsById((prev) => ({ ...prev, [action.cardId]: snapshot }));
        toast.error('Could not undo card move', { description: updateError.message });
        return;
      }

      if (data) {
        setCardsById((prev) => ({ ...prev, [action.cardId]: data as Card }));
      }
      toast.success('Card returned to previous position');
    },
    []
  );

  const undo = useUndo({
    accessToken: session?.access_token,
    onCommitDelete: commitDeleteCard,
    onRestoreMove: restoreCardMove,
  });

  const profilesById = useMemo(() => {
    const map: Record<string, Profile> = {};
    for (const member of members) {
      if (member.profile) {
        map[member.user_id] = member.profile;
      }
    }
    return map;
  }, [members]);

  const currentWorkspace = useMemo(
    () => workspaces.find((w) => w.id === currentWorkspaceId) ?? null,
    [workspaces, currentWorkspaceId]
  );

  const currentBoard = useMemo(
    () => boards.find((b) => b.id === currentBoardId) ?? null,
    [boards, currentBoardId]
  );

  const currentUserRole: WorkspaceRole | null = useMemo(() => {
    if (!user) return null;
    const found = members.find((m) => m.user_id === user.id);
    return found?.role ?? null;
  }, [members, user]);

  // Visible cards excluding any cards hidden in the 6-second pending-delete state
  const visibleCards = useMemo(() => {
    const result: Card[] = [];
    for (const card of Object.values(cardsById)) {
      if (!undo.pendingDeleteIds.has(card.id)) {
        result.push(card);
      }
    }
    return result;
  }, [cardsById, undo.pendingDeleteIds]);

  // Load workspace members & invitations
  const loadWorkspaceDetails = useCallback(async (workspaceId: string) => {
    const [membersRes, boardsRes, invitesRes] = await Promise.all([
      supabase
        .from('workspace_members')
        .select('*, profile:profiles(*)')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: true }),
      supabase
        .from('boards')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: true }),
      supabase
        .from('workspace_invitations')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
    ]);

    if (membersRes.error) throw membersRes.error;
    if (boardsRes.error) throw boardsRes.error;

    setMembers((membersRes.data ?? []) as WorkspaceMember[]);
    const loadedBoards = (boardsRes.data ?? []) as Board[];
    setBoards(loadedBoards);
    setInvitations((invitesRes.data ?? []) as WorkspaceInvitation[]);

    return loadedBoards;
  }, []);

  // Load columns & cards for the selected board
  const loadBoardData = useCallback(async (boardId: string) => {
    setLoadingBoard(true);
    setError(null);
    try {
      const [colsRes, cardsRes] = await Promise.all([
        supabase
          .from('columns')
          .select('*')
          .eq('board_id', boardId)
          .order('position', { ascending: true }),
        supabase
          .from('cards')
          .select('*')
          .eq('board_id', boardId)
          .order('position', { ascending: true }),
      ]);

      if (colsRes.error) throw colsRes.error;
      if (cardsRes.error) throw cardsRes.error;

      setColumns((colsRes.data ?? []) as Column[]);
      const mapped: Record<string, Card> = {};
      for (const c of (cardsRes.data ?? []) as Card[]) {
        mapped[c.id] = {
          ...c,
          labels: Array.isArray(c.labels) ? c.labels : [],
        };
      }
      setCardsById(mapped);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to load board');
      setError(msg);
      toast.error('Failed to load board data', { description: msg });
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  const fetchPendingInvitesForUser = useCallback(async () => {
    if (!user?.email) return;
    const { data } = await supabase
      .from('workspace_invitations')
      .select('*, workspace:workspaces(name)')
      .ilike('email', user.email)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString());

    if (data) {
      setPendingUserInvites(
        data.map((row) => ({
          ...(row as WorkspaceInvitation),
          workspace_name: (row as { workspace?: { name?: string } }).workspace?.name,
        }))
      );
    }
  }, [user?.email]);

  // Initial bootstrap: ensure user has at least 1 workspace & board
  const initializeWorkspaces = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setBootstrapping(false);
      return;
    }

    setBootstrapping(true);
    setError(null);

    try {
      const { data: initialWsData, error: wsError } = await supabase
        .from('workspaces')
        .select('*')
        .order('created_at', { ascending: true });

      if (wsError) throw wsError;
      let wsData = initialWsData;

      if (!wsData || wsData.length === 0) {
        const fallbackName =
          (user.user_metadata?.username as string | undefined) ||
          (user.user_metadata?.full_name as string | undefined) ||
          user.email?.split('@')[0] ||
          'User';
        await supabase.from('profiles').upsert({
          id: user.id,
          email: user.email ?? null,
          username: fallbackName,
          avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
        });

        const { error: bootError } = await supabase.rpc('bootstrap_user_workspace');
        if (bootError) throw bootError;

        const refreshed = await supabase
          .from('workspaces')
          .select('*')
          .order('created_at', { ascending: true });
        if (refreshed.error) throw refreshed.error;
        wsData = refreshed.data ?? [];
      }

      const workspaceList = wsData as Workspace[];
      setWorkspaces(workspaceList);

      const savedWsId = window.localStorage.getItem(LAST_WORKSPACE_KEY);
      const activeWs =
        workspaceList.find((w) => w.id === savedWsId) ?? workspaceList[0] ?? null;

      if (activeWs) {
        setCurrentWorkspaceId(activeWs.id);
        window.localStorage.setItem(LAST_WORKSPACE_KEY, activeWs.id);

        let loadedBoards = await loadWorkspaceDetails(activeWs.id);
        if (loadedBoards.length === 0) {
          const { error: createBoardErr } = await supabase.rpc('create_board_with_defaults', {
            p_workspace_id: activeWs.id,
            p_title: 'Main Board',
            p_description: 'Organize tasks and track progress in real time.',
          });
          if (!createBoardErr) {
            loadedBoards = await loadWorkspaceDetails(activeWs.id);
          }
        }

        const savedBoardId = window.localStorage.getItem(LAST_BOARD_KEY);
        const activeBoard =
          loadedBoards.find((b) => b.id === savedBoardId) ?? loadedBoards[0] ?? null;

        if (activeBoard) {
          setCurrentBoardId(activeBoard.id);
          window.localStorage.setItem(LAST_BOARD_KEY, activeBoard.id);
          await loadBoardData(activeBoard.id);
        }
      }

      await fetchPendingInvitesForUser();
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to initialize workspace');
      setError(msg);
      toast.error('Workspace initialization failed', { description: msg });
    } finally {
      setBootstrapping(false);
    }
  }, [user, loadWorkspaceDetails, loadBoardData, fetchPendingInvitesForUser]);

  useEffect(() => {
    void initializeWorkspaces();
  }, [initializeWorkspaces]);

  // Switch workspace
  const selectWorkspace = useCallback(
    async (workspaceId: string) => {
      if (workspaceId === currentWorkspaceId) return;
      undo.flushPendingDeletes();
      setCurrentWorkspaceId(workspaceId);
      window.localStorage.setItem(LAST_WORKSPACE_KEY, workspaceId);
      setColumns([]);
      setCardsById({});

      try {
        const loadedBoards = await loadWorkspaceDetails(workspaceId);
        const nextBoard = loadedBoards[0] ?? null;
        if (nextBoard) {
          setCurrentBoardId(nextBoard.id);
          window.localStorage.setItem(LAST_BOARD_KEY, nextBoard.id);
          await loadBoardData(nextBoard.id);
        } else {
          setCurrentBoardId(null);
        }
      } catch (err) {
        toast.error('Failed to switch workspace', {
          description: getErrorMessage(err),
        });
      }
    },
    [currentWorkspaceId, undo, loadWorkspaceDetails, loadBoardData]
  );

  // Switch board
  const selectBoard = useCallback(
    async (boardId: string) => {
      if (boardId === currentBoardId) return;
      undo.flushPendingDeletes();
      setCurrentBoardId(boardId);
      window.localStorage.setItem(LAST_BOARD_KEY, boardId);
      await loadBoardData(boardId);
    },
    [currentBoardId, undo, loadBoardData]
  );

  // ============================================================================
  // REALTIME EVENT HANDLERS (Reconciled with optimistic state & pending deletes)
  // ============================================================================

  const handleCardRealtime = useCallback(
    (payload: RealtimePostgresChangesPayload<Card>) => {
      if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
        const incoming = payload.new as Card;
        if (undo.pendingDeleteIdsRef.current.has(incoming.id)) return;
        if (inFlightCardsRef.current.has(incoming.id)) return;

        setCardsById((prev) => ({
          ...prev,
          [incoming.id]: {
            ...incoming,
            labels: Array.isArray(incoming.labels) ? incoming.labels : [],
          },
        }));
      } else if (payload.eventType === 'DELETE') {
        const oldCard = payload.old as Partial<Card>;
        if (!oldCard.id) return;
        setCardsById((prev) => {
          if (!prev[oldCard.id!]) return prev;
          const next = { ...prev };
          delete next[oldCard.id!];
          return next;
        });
      }
    },
    [undo.pendingDeleteIdsRef]
  );

  const handleColumnRealtime = useCallback((payload: RealtimePostgresChangesPayload<Column>) => {
    if (payload.eventType === 'INSERT') {
      const incoming = payload.new as Column;
      if (inFlightColumnsRef.current.has(incoming.id)) return;
      setColumns((prev) => {
        if (prev.some((c) => c.id === incoming.id)) {
          return prev
            .map((c) => (c.id === incoming.id ? incoming : c))
            .sort((a, b) => a.position - b.position);
        }
        return [...prev, incoming].sort((a, b) => a.position - b.position);
      });
    } else if (payload.eventType === 'UPDATE') {
      const incoming = payload.new as Column;
      if (inFlightColumnsRef.current.has(incoming.id)) return;
      setColumns((prev) =>
        prev
          .map((c) => (c.id === incoming.id ? incoming : c))
          .sort((a, b) => a.position - b.position)
      );
    } else if (payload.eventType === 'DELETE') {
      const oldCol = payload.old as Partial<Column>;
      if (!oldCol.id) return;
      setColumns((prev) => prev.filter((c) => c.id !== oldCol.id));
      setCardsById((prev) => {
        const next: Record<string, Card> = {};
        for (const [id, card] of Object.entries(prev)) {
          if (card.column_id !== oldCol.id) next[id] = card;
        }
        return next;
      });
    }
  }, []);

  const handleBoardRealtime = useCallback((payload: RealtimePostgresChangesPayload<Board>) => {
    if (payload.eventType === 'UPDATE') {
      const incoming = payload.new as Board;
      setBoards((prev) => prev.map((b) => (b.id === incoming.id ? incoming : b)));
    } else if (payload.eventType === 'DELETE') {
      const oldBoard = payload.old as Partial<Board>;
      if (!oldBoard.id) return;
      setBoards((prev) => prev.filter((b) => b.id !== oldBoard.id));
    }
  }, []);

  const handleCommentRealtime = useCallback(
    async (payload: RealtimePostgresChangesPayload<CardComment>) => {
      if (payload.eventType === 'INSERT') {
        const incoming = payload.new as CardComment;
        let author = profilesById[incoming.user_id];
        if (!author) {
          const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', incoming.user_id)
            .maybeSingle();
          if (data) author = data as Profile;
        }
        setCommentsByCardId((prev) => {
          const existing = prev[incoming.card_id] ?? [];
          if (existing.some((c) => c.id === incoming.id)) return prev;
          return {
            ...prev,
            [incoming.card_id]: [...existing, { ...incoming, author }],
          };
        });
      } else if (payload.eventType === 'DELETE') {
        const oldComment = payload.old as Partial<CardComment>;
        if (!oldComment.id) return;
        setCommentsByCardId((prev) => {
          const next = { ...prev };
          for (const cardId of Object.keys(next)) {
            next[cardId] = next[cardId].filter((c) => c.id !== oldComment.id);
          }
          return next;
        });
      }
    },
    [profilesById]
  );

  const handleMemberRealtime = useCallback(() => {
    if (currentWorkspaceId) {
      void supabase
        .from('workspace_members')
        .select('*, profile:profiles(*)')
        .eq('workspace_id', currentWorkspaceId)
        .order('created_at', { ascending: true })
        .then(({ data }) => {
          if (data) setMembers(data as WorkspaceMember[]);
        });
    }
  }, [currentWorkspaceId]);

  const handleResync = useCallback(() => {
    if (currentBoardId) {
      void loadBoardData(currentBoardId);
    }
  }, [currentBoardId, loadBoardData]);

  const { connectionStatus, reconnect } = useRealtime({
    boardId: currentBoardId,
    workspaceId: currentWorkspaceId,
    onCardEvent: handleCardRealtime,
    onColumnEvent: handleColumnRealtime,
    onBoardEvent: handleBoardRealtime,
    onCommentEvent: handleCommentRealtime,
    onMemberEvent: handleMemberRealtime,
    onResync: handleResync,
  });

  // ============================================================================
  // CARD OPERATIONS (Optimistic + Rollback)
  // ============================================================================

  const createCard = useCallback(
    async (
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
    ) => {
      if (!currentBoardId || !user) return null;

      const col = columnsRef.current.find((c) => c.id === columnId);
      const colCards = Object.values(cardsByIdRef.current)
        .filter((c) => c.column_id === columnId && !undo.pendingDeleteIdsRef.current.has(c.id))
        .sort((a, b) => a.position - b.position);

      const maxPos = colCards.length > 0 ? colCards[colCards.length - 1].position : 0;
      const newPosition = maxPos + 1000;
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      const optimisticCard: Card = {
        id,
        board_id: currentBoardId,
        column_id: columnId,
        title: input.title.trim(),
        description: input.description ?? '',
        priority: input.priority ?? 'medium',
        status: input.status ?? (col ? inferStatusFromColumnTitle(col.title) : 'todo'),
        assignee_id: input.assignee_id ?? null,
        due_date: input.due_date ?? null,
        position: newPosition,
        labels: input.labels ?? [],
        created_by: user.id,
        created_at: nowIso,
        updated_at: nowIso,
      };

      inFlightCardsRef.current.add(id);
      setCardsById((prev) => ({ ...prev, [id]: optimisticCard }));

      const { data, error: insertError } = await supabase
        .from('cards')
        .insert({
          id,
          board_id: currentBoardId,
          column_id: columnId,
          title: optimisticCard.title,
          description: optimisticCard.description,
          priority: optimisticCard.priority,
          status: optimisticCard.status,
          assignee_id: optimisticCard.assignee_id,
          due_date: optimisticCard.due_date,
          position: optimisticCard.position,
          labels: optimisticCard.labels,
          created_by: user.id,
        })
        .select('*')
        .single();

      inFlightCardsRef.current.delete(id);

      if (insertError) {
        setCardsById((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        toast.error('Failed to create card', { description: insertError.message });
        return null;
      }

      if (data) {
        setCardsById((prev) => ({
          ...prev,
          [id]: { ...(data as Card), labels: Array.isArray(data.labels) ? data.labels : [] },
        }));
      }
      return data as Card;
    },
    [currentBoardId, user, undo.pendingDeleteIdsRef]
  );

  const updateCard = useCallback(
    async (
      cardId: string,
      updates: Partial<
        Pick<
          Card,
          'title' | 'description' | 'priority' | 'status' | 'assignee_id' | 'due_date' | 'labels' | 'column_id'
        >
      >
    ) => {
      const existing = cardsByIdRef.current[cardId];
      if (!existing) return;

      const snapshot = { ...existing };
      const optimistic: Card = {
        ...existing,
        ...updates,
        updated_at: new Date().toISOString(),
      };

      inFlightCardsRef.current.add(cardId);
      setCardsById((prev) => ({ ...prev, [cardId]: optimistic }));

      const { data, error: updateError } = await supabase
        .from('cards')
        .update(updates)
        .eq('id', cardId)
        .select('*')
        .single();

      inFlightCardsRef.current.delete(cardId);

      if (updateError) {
        setCardsById((prev) => ({ ...prev, [cardId]: snapshot }));
        toast.error('Failed to update card', { description: updateError.message });
        return;
      }

      if (data) {
        setCardsById((prev) => ({
          ...prev,
          [cardId]: { ...(data as Card), labels: Array.isArray(data.labels) ? data.labels : [] },
        }));
      }
    },
    []
  );

  const duplicateCard = useCallback(
    async (card: Card) => {
      const colCards = Object.values(cardsByIdRef.current)
        .filter((c) => c.column_id === card.column_id && !undo.pendingDeleteIdsRef.current.has(c.id))
        .sort((a, b) => a.position - b.position);

      const idx = colCards.findIndex((c) => c.id === card.id);
      const nextCard = idx >= 0 ? colCards[idx + 1] : undefined;
      const position = computeInsertPosition(card.position, nextCard?.position);

      if (!currentBoardId || !user) return;
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const copyTitle = `${card.title} (Copy)`;

      const optimistic: Card = {
        ...card,
        id,
        title: copyTitle,
        position,
        created_by: user.id,
        created_at: nowIso,
        updated_at: nowIso,
      };

      inFlightCardsRef.current.add(id);
      setCardsById((prev) => ({ ...prev, [id]: optimistic }));

      const { data, error: insertError } = await supabase
        .from('cards')
        .insert({
          id,
          board_id: currentBoardId,
          column_id: card.column_id,
          title: copyTitle,
          description: card.description,
          priority: card.priority,
          status: card.status,
          assignee_id: card.assignee_id,
          due_date: card.due_date,
          position,
          labels: card.labels,
          created_by: user.id,
        })
        .select('*')
        .single();

      inFlightCardsRef.current.delete(id);

      if (insertError) {
        setCardsById((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        toast.error('Failed to duplicate card', { description: insertError.message });
        return;
      }

      if (data) {
        setCardsById((prev) => ({ ...prev, [id]: data as Card }));
        toast.success('Card duplicated');
      }
    },
    [currentBoardId, user, undo.pendingDeleteIdsRef]
  );

  // Soft delete with 6-second undo window
  const deleteCardWithUndo = useCallback(
    (card: Card) => {
      undo.scheduleCardDelete(card);
    },
    [undo]
  );

  // Move card via Drag-and-Drop with 6-second Undo support
  const moveCard = useCallback(
    async (
      cardId: string,
      targetColumnId: string,
      targetIndex: number,
      options?: { recordUndo?: boolean }
    ) => {
      const card = cardsByIdRef.current[cardId];
      if (!card) return;

      const targetColumn = columnsRef.current.find((c) => c.id === targetColumnId);
      if (!targetColumn) return;

      const targetColCards = Object.values(cardsByIdRef.current)
        .filter(
          (c) =>
            c.column_id === targetColumnId &&
            c.id !== cardId &&
            !undo.pendingDeleteIdsRef.current.has(c.id)
        )
        .sort((a, b) => a.position - b.position);

      // Strict WIP check if enabled on board
      if (
        currentBoard?.strict_wip &&
        card.column_id !== targetColumnId &&
        targetColumn.wip_limit !== null &&
        targetColCards.length >= targetColumn.wip_limit
      ) {
        toast.warning(`WIP limit (${targetColumn.wip_limit}) reached in "${targetColumn.title}"`);
        return;
      }

      const clampedIndex = Math.max(0, Math.min(targetIndex, targetColCards.length));
      const prevNeighbor = targetColCards[clampedIndex - 1];
      const nextNeighbor = targetColCards[clampedIndex];
      const newPosition = computeInsertPosition(prevNeighbor?.position, nextNeighbor?.position);

      const newStatus =
        card.column_id !== targetColumnId
          ? inferStatusFromColumnTitle(targetColumn.title)
          : card.status;

      // No-op check
      if (
        card.column_id === targetColumnId &&
        Math.abs(card.position - newPosition) < 0.0001
      ) {
        return;
      }

      const fromColumnId = card.column_id;
      const fromPosition = card.position;
      const fromStatus = card.status;

      const snapshot = { ...card };
      const optimistic: Card = {
        ...card,
        column_id: targetColumnId,
        position: newPosition,
        status: newStatus,
        updated_at: new Date().toISOString(),
      };

      inFlightCardsRef.current.add(cardId);
      setCardsById((prev) => ({ ...prev, [cardId]: optimistic }));

      if (options?.recordUndo !== false) {
        undo.recordCardMove({
          cardId,
          cardTitle: card.title,
          fromColumnId,
          fromPosition,
          fromStatus,
          toColumnId: targetColumnId,
          toPosition: newPosition,
        });
      }

      const { data, error: updateError } = await supabase
        .from('cards')
        .update({
          column_id: targetColumnId,
          position: newPosition,
          status: newStatus,
        })
        .eq('id', cardId)
        .select('*')
        .single();

      inFlightCardsRef.current.delete(cardId);

      if (updateError) {
        setCardsById((prev) => ({ ...prev, [cardId]: snapshot }));
        toast.error('Failed to move card', { description: updateError.message });
        return;
      }

      if (data) {
        setCardsById((prev) => ({
          ...prev,
          [cardId]: { ...(data as Card), labels: Array.isArray(data.labels) ? data.labels : [] },
        }));
      }
    },
    [currentBoard?.strict_wip, undo]
  );

  // ============================================================================
  // COLUMN OPERATIONS
  // ============================================================================

  const createColumn = useCallback(
    async (title: string, wipLimit: number | null = null) => {
      if (!currentBoardId) return;
      const maxPos =
        columnsRef.current.length > 0
          ? Math.max(...columnsRef.current.map((c) => c.position))
          : 0;

      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const optimisticCol: Column = {
        id,
        board_id: currentBoardId,
        title: title.trim(),
        position: maxPos + 1000,
        wip_limit: wipLimit,
        created_at: nowIso,
        updated_at: nowIso,
      };

      inFlightColumnsRef.current.add(id);
      setColumns((prev) => [...prev, optimisticCol]);

      const { data, error: insertError } = await supabase
        .from('columns')
        .insert({
          id,
          board_id: currentBoardId,
          title: optimisticCol.title,
          position: optimisticCol.position,
          wip_limit: wipLimit,
        })
        .select('*')
        .single();

      inFlightColumnsRef.current.delete(id);

      if (insertError) {
        setColumns((prev) => prev.filter((c) => c.id !== id));
        toast.error('Failed to create column', { description: insertError.message });
        return;
      }

      if (data) {
        setColumns((prev) =>
          prev.map((c) => (c.id === id ? (data as Column) : c)).sort((a, b) => a.position - b.position)
        );
      }
    },
    [currentBoardId]
  );

  const updateColumn = useCallback(
    async (columnId: string, updates: Partial<Pick<Column, 'title' | 'wip_limit'>>) => {
      const existing = columnsRef.current.find((c) => c.id === columnId);
      if (!existing) return;

      const snapshot = [...columnsRef.current];
      inFlightColumnsRef.current.add(columnId);
      setColumns((prev) =>
        prev.map((c) => (c.id === columnId ? { ...c, ...updates } : c))
      );

      const { data, error: updateError } = await supabase
        .from('columns')
        .update(updates)
        .eq('id', columnId)
        .select('*')
        .single();

      inFlightColumnsRef.current.delete(columnId);

      if (updateError) {
        setColumns(snapshot);
        toast.error('Failed to update column', { description: updateError.message });
        return;
      }

      if (data) {
        setColumns((prev) => prev.map((c) => (c.id === columnId ? (data as Column) : c)));
      }
    },
    []
  );

  const reorderColumn = useCallback(async (columnId: string, targetIndex: number) => {
    const current = [...columnsRef.current].sort((a, b) => a.position - b.position);
    const oldIndex = current.findIndex((c) => c.id === columnId);
    if (oldIndex === -1 || oldIndex === targetIndex) return;

    const without = current.filter((c) => c.id !== columnId);
    const clamped = Math.max(0, Math.min(targetIndex, without.length));
    const prevCol = without[clamped - 1];
    const nextCol = without[clamped];
    const newPosition = computeInsertPosition(prevCol?.position, nextCol?.position);

    const snapshot = [...current];
    inFlightColumnsRef.current.add(columnId);
    setColumns((prev) =>
      prev
        .map((c) => (c.id === columnId ? { ...c, position: newPosition } : c))
        .sort((a, b) => a.position - b.position)
    );

    const { error: updateError } = await supabase
      .from('columns')
      .update({ position: newPosition })
      .eq('id', columnId);

    inFlightColumnsRef.current.delete(columnId);

    if (updateError) {
      setColumns(snapshot);
      toast.error('Failed to reorder column', { description: updateError.message });
    }
  }, []);

  const deleteColumn = useCallback(async (columnId: string) => {
    const snapshotCols = [...columnsRef.current];
    const snapshotCards = { ...cardsByIdRef.current };

    inFlightColumnsRef.current.add(columnId);
    setColumns((prev) => prev.filter((c) => c.id !== columnId));
    setCardsById((prev) => {
      const next: Record<string, Card> = {};
      for (const [id, c] of Object.entries(prev)) {
        if (c.column_id !== columnId) next[id] = c;
      }
      return next;
    });

    const { error: delError } = await supabase.from('columns').delete().eq('id', columnId);
    inFlightColumnsRef.current.delete(columnId);

    if (delError) {
      setColumns(snapshotCols);
      setCardsById(snapshotCards);
      toast.error('Failed to delete column', { description: delError.message });
    } else {
      toast.success('Column deleted');
    }
  }, []);

  // ============================================================================
  // BOARD, WORKSPACE, COMMENTS & INVITATIONS
  // ============================================================================

  const createWorkspace = useCallback(
    async (name: string) => {
      if (!user) return;
      const { data, error: wsErr } = await supabase
        .from('workspaces')
        .insert({ name: name.trim(), owner_id: user.id })
        .select('*')
        .single();

      if (wsErr || !data) {
        toast.error('Failed to create workspace', { description: wsErr?.message });
        return;
      }

      const ws = data as Workspace;
      setWorkspaces((prev) => [...prev, ws]);

      await supabase.rpc('create_board_with_defaults', {
        p_workspace_id: ws.id,
        p_title: 'Main Board',
        p_description: 'Sprint & task tracking board',
      });

      await selectWorkspace(ws.id);
      toast.success(`Workspace "${ws.name}" created`);
    },
    [user, selectWorkspace]
  );

  const createBoard = useCallback(
    async (title: string, description = '') => {
      if (!currentWorkspaceId) return;
      const { data: boardId, error: rpcErr } = await supabase.rpc('create_board_with_defaults', {
        p_workspace_id: currentWorkspaceId,
        p_title: title,
        p_description: description,
      });

      if (rpcErr || !boardId) {
        toast.error('Failed to create board', { description: rpcErr?.message });
        return;
      }

      const loadedBoards = await loadWorkspaceDetails(currentWorkspaceId);
      const created = loadedBoards.find((b) => b.id === boardId);
      if (created) {
        setCurrentBoardId(created.id);
        window.localStorage.setItem(LAST_BOARD_KEY, created.id);
        await loadBoardData(created.id);
        toast.success(`Board "${created.title}" created`);
      }
    },
    [currentWorkspaceId, loadWorkspaceDetails, loadBoardData]
  );

  const updateBoardSettings = useCallback(
    async (
      boardId: string,
      updates: Partial<Pick<Board, 'title' | 'description' | 'label_presets' | 'strict_wip'>>
    ) => {
      const { data, error: updErr } = await supabase
        .from('boards')
        .update(updates)
        .eq('id', boardId)
        .select('*')
        .single();

      if (updErr) {
        toast.error('Failed to update board settings', { description: updErr.message });
        return;
      }

      if (data) {
        setBoards((prev) => prev.map((b) => (b.id === boardId ? (data as Board) : b)));
        toast.success('Board settings updated');
      }
    },
    []
  );

  const deleteBoard = useCallback(
    async (boardId: string) => {
      if (boards.length <= 1) {
        toast.error('A workspace must have at least one board');
        return;
      }
      const { error: delErr } = await supabase.from('boards').delete().eq('id', boardId);
      if (delErr) {
        toast.error('Failed to delete board', { description: delErr.message });
        return;
      }
      const remaining = boards.filter((b) => b.id !== boardId);
      setBoards(remaining);
      if (currentBoardId === boardId && remaining[0]) {
        await selectBoard(remaining[0].id);
      }
      toast.success('Board deleted');
    },
    [boards, currentBoardId, selectBoard]
  );

  const inviteCollaborator = useCallback(
    async (email: string, role: Exclude<WorkspaceRole, 'owner'> = 'member') => {
      if (!currentWorkspaceId || !user) return null;
      const { data, error: invErr } = await supabase
        .from('workspace_invitations')
        .insert({
          workspace_id: currentWorkspaceId,
          email: email.trim().toLowerCase(),
          role,
          invited_by: user.id,
        })
        .select('*')
        .single();

      if (invErr) {
        toast.error('Failed to create invitation', { description: invErr.message });
        return null;
      }

      const invitation = data as WorkspaceInvitation;
      setInvitations((prev) => [invitation, ...prev]);
      toast.success(`Invitation created for ${invitation.email}`);
      return invitation;
    },
    [currentWorkspaceId, user]
  );

  const revokeInvitation = useCallback(async (invitationId: string) => {
    const { error: revErr } = await supabase
      .from('workspace_invitations')
      .update({ status: 'revoked' })
      .eq('id', invitationId);

    if (revErr) {
      toast.error('Failed to revoke invitation', { description: revErr.message });
      return;
    }
    setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
    toast.success('Invitation revoked');
  }, []);

  const acceptInvitationToken = useCallback(
    async (token: string) => {
      const { data: wsId, error: rpcErr } = await supabase.rpc('accept_workspace_invitation', {
        p_token: token,
      });
      if (rpcErr) {
        toast.error('Could not accept invitation', { description: rpcErr.message });
        return null;
      }
      await initializeWorkspaces();
      if (wsId) {
        await selectWorkspace(wsId as string);
      }
      toast.success('Joined workspace!');
      return wsId as string;
    },
    [initializeWorkspaces, selectWorkspace]
  );

  const removeMember = useCallback(async (memberId: string) => {
    const { error: remErr } = await supabase
      .from('workspace_members')
      .delete()
      .eq('id', memberId);

    if (remErr) {
      toast.error('Failed to remove member', { description: remErr.message });
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    toast.success('Member removed');
  }, []);

  const loadCardComments = useCallback(async (cardId: string) => {
    const { data, error: cErr } = await supabase
      .from('card_comments')
      .select('*, author:profiles(*)')
      .eq('card_id', cardId)
      .order('created_at', { ascending: true });

    if (!cErr && data) {
      setCommentsByCardId((prev) => ({
        ...prev,
        [cardId]: data as CardComment[],
      }));
    }
  }, []);

  const addCardComment = useCallback(
    async (cardId: string, content: string) => {
      if (!currentBoardId || !user || !content.trim()) return;
      const { data, error: insErr } = await supabase
        .from('card_comments')
        .insert({
          card_id: cardId,
          board_id: currentBoardId,
          user_id: user.id,
          content: content.trim(),
        })
        .select('*, author:profiles(*)')
        .single();

      if (insErr) {
        toast.error('Failed to post comment', { description: insErr.message });
        return;
      }

      if (data) {
        setCommentsByCardId((prev) => {
          const existing = prev[cardId] ?? [];
          if (existing.some((c) => c.id === data.id)) return prev;
          return { ...prev, [cardId]: [...existing, data as CardComment] };
        });
      }
    },
    [currentBoardId, user]
  );

  const deleteCardComment = useCallback(async (cardId: string, commentId: string) => {
    const { error: delErr } = await supabase
      .from('card_comments')
      .delete()
      .eq('id', commentId);

    if (delErr) {
      toast.error('Failed to delete comment', { description: delErr.message });
      return;
    }
    setCommentsByCardId((prev) => ({
      ...prev,
      [cardId]: (prev[cardId] ?? []).filter((c) => c.id !== commentId),
    }));
  }, []);

  return {
    workspaces,
    currentWorkspace,
    currentWorkspaceId,
    members,
    profilesById,
    invitations,
    pendingUserInvites,
    currentUserRole,
    boards,
    currentBoard,
    currentBoardId,
    columns,
    cards: visibleCards,
    cardsById,
    commentsByCardId,
    bootstrapping,
    loadingBoard,
    error,
    connectionStatus,
    reconnect,
    undoQueue: undo.undoQueue,
    handleUndo: undo.handleUndo,
    dismissUndo: undo.dismissUndo,
    selectWorkspace,
    selectBoard,
    createWorkspace,
    createBoard,
    updateBoardSettings,
    deleteBoard,
    createColumn,
    updateColumn,
    reorderColumn,
    deleteColumn,
    createCard,
    updateCard,
    duplicateCard,
    deleteCardWithUndo,
    moveCard,
    inviteCollaborator,
    revokeInvitation,
    acceptInvitationToken,
    removeMember,
    loadCardComments,
    addCardComment,
    deleteCardComment,
    refreshBoard: () =>
      currentBoardId ? loadBoardData(currentBoardId) : initializeWorkspaces(),
  };
}
