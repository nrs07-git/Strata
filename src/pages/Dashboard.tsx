import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { ActivityDrawer } from '@/components/activity/ActivityDrawer';
import { UndoToast } from '@/components/common/UndoToast';
import { AddCardDialog } from '@/components/kanban/AddCardDialog';
import { CardModal } from '@/components/kanban/CardModal';
import { ColumnSettings } from '@/components/kanban/ColumnSettings';
import { KanbanBoard } from '@/components/kanban/KanbanBoard';
import { Navbar } from '@/components/layout/Navbar';
import { BoardSettingsModal } from '@/components/modals/BoardSettingsModal';
import { CreateEntityModal } from '@/components/modals/CreateEntityModal';
import { ProfileModal } from '@/components/modals/ProfileModal';
import { WorkspaceMembersModal } from '@/components/modals/WorkspaceMembersModal';
import { Button } from '@/components/ui/button';
import { useActivity } from '@/hooks/useActivity';
import { useBoard } from '@/hooks/useBoard';
import { cn } from '@/lib/utils';
import type { Card, Column, Label } from '@/types/database';
import { DEFAULT_FILTERS, type BoardFilters } from '@/types/kanban';

export default function Dashboard() {
  const board = useBoard();
  const activity = useActivity({
    boardId: board.currentBoardId,
    profilesById: board.profilesById,
  });

  const [filters, setFilters] = useState<BoardFilters>(DEFAULT_FILTERS);
  const [activityOpen, setActivityOpen] = useState(false);

  // Active modals & target records
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [addCardColumn, setAddCardColumn] = useState<Column | null>(null);
  const [settingsColumn, setSettingsColumn] = useState<Column | null>(null);
  const [boardSettingsOpen, setBoardSettingsOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [createEntityMode, setCreateEntityMode] = useState<'workspace' | 'board' | null>(null);

  const selectedCard = useMemo(
    () => (selectedCardId ? board.cardsById[selectedCardId] ?? null : null),
    [selectedCardId, board.cardsById]
  );

  const handleSelectCard = useCallback((card: Card) => {
    setSelectedCardId(card.id);
  }, []);

  const handleRenameColumn = useCallback(
    async (columnId: string, title: string) => {
      await board.updateColumn(columnId, { title });
    },
    [board]
  );

  const handleSaveColumnSettings = useCallback(
    async (columnId: string, updates: { title: string; wip_limit: number | null }) => {
      await board.updateColumn(columnId, updates);
    },
    [board]
  );

  const handleMoveCardToColumn = useCallback(
    async (cardId: string, targetColumnId: string) => {
      const targetCards = board.cards.filter((c) => c.column_id === targetColumnId);
      await board.moveCard(cardId, targetColumnId, targetCards.length);
    },
    [board]
  );

  const handleAddLabelPreset = useCallback(
    async (label: Label) => {
      if (!board.currentBoard) return;
      const current = board.currentBoard.label_presets ?? [];
      if (current.some((l) => l.name.toLowerCase() === label.name.toLowerCase())) return;
      await board.updateBoardSettings(board.currentBoard.id, {
        label_presets: [...current, label],
      });
    },
    [board]
  );

  const handleClearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background board-mesh-bg">
      <Navbar
        workspaces={board.workspaces}
        currentWorkspace={board.currentWorkspace}
        boards={board.boards}
        currentBoard={board.currentBoard}
        members={board.members}
        pendingUserInvites={board.pendingUserInvites}
        filters={filters}
        onFiltersChange={setFilters}
        connectionStatus={board.connectionStatus}
        onReconnect={board.reconnect}
        activityOpen={activityOpen}
        onToggleActivity={() => setActivityOpen((o) => !o)}
        onSelectWorkspace={board.selectWorkspace}
        onSelectBoard={board.selectBoard}
        onOpenCreateWorkspace={() => setCreateEntityMode('workspace')}
        onOpenCreateBoard={() => setCreateEntityMode('board')}
        onOpenBoardSettings={() => setBoardSettingsOpen(true)}
        onOpenMembersModal={() => setMembersModalOpen(true)}
        onOpenProfileModal={() => setProfileModalOpen(true)}
        onAcceptInviteToken={board.acceptInvitationToken}
      />

      <main
        className={cn(
          'flex-1 flex flex-col min-h-0 transition-[padding] duration-300 ease-out',
          activityOpen && 'lg:pr-[360px]'
        )}
      >
        {board.error && !board.bootstrapping ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-lg font-semibold">Unable to load board</h2>
              <p className="text-sm text-muted-foreground">{board.error}</p>
            </div>
            <Button onClick={() => void board.refreshBoard()} variant="outline">
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Try Again
            </Button>
          </div>
        ) : (
          <KanbanBoard
            columns={board.columns}
            cards={board.cards}
            profilesById={board.profilesById}
            filters={filters}
            loading={board.bootstrapping || board.loadingBoard}
            onAddCard={(col) => setAddCardColumn(col)}
            onSelectCard={handleSelectCard}
            onDuplicateCard={board.duplicateCard}
            onDeleteCard={board.deleteCardWithUndo}
            onMoveCard={board.moveCard}
            onCreateColumn={(title) => board.createColumn(title, null)}
            onRenameColumn={handleRenameColumn}
            onOpenColumnSettings={(col) => setSettingsColumn(col)}
            onMoveColumn={board.reorderColumn}
            onDeleteColumn={board.deleteColumn}
            onClearFilters={handleClearFilters}
          />
        )}
      </main>

      <ActivityDrawer
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
        activities={activity.activities}
        loading={activity.loading}
        onRefresh={activity.refresh}
      />

      {/* Card Detail Modal */}
      <CardModal
        card={selectedCard}
        open={Boolean(selectedCard)}
        onOpenChange={(open) => {
          if (!open) setSelectedCardId(null);
        }}
        columns={board.columns}
        members={board.members}
        labelPresets={board.currentBoard?.label_presets ?? []}
        comments={selectedCard ? board.commentsByCardId[selectedCard.id] ?? [] : []}
        onLoadComments={board.loadCardComments}
        onAddComment={board.addCardComment}
        onDeleteComment={board.deleteCardComment}
        onUpdateCard={board.updateCard}
        onMoveToColumn={handleMoveCardToColumn}
        onDuplicateCard={board.duplicateCard}
        onDeleteCard={board.deleteCardWithUndo}
        onAddLabelPreset={handleAddLabelPreset}
      />

      {/* Add Card Dialog */}
      <AddCardDialog
        open={Boolean(addCardColumn)}
        onOpenChange={(open) => {
          if (!open) setAddCardColumn(null);
        }}
        column={addCardColumn}
        members={board.members}
        labelPresets={board.currentBoard?.label_presets ?? []}
        onCreate={board.createCard}
      />

      {/* Column WIP & Rename Settings */}
      <ColumnSettings
        column={settingsColumn}
        open={Boolean(settingsColumn)}
        onOpenChange={(open) => {
          if (!open) setSettingsColumn(null);
        }}
        onSave={handleSaveColumnSettings}
      />

      {/* Board Settings */}
      <BoardSettingsModal
        open={boardSettingsOpen}
        onOpenChange={setBoardSettingsOpen}
        board={board.currentBoard}
        canDelete={
          board.boards.length > 1 &&
          (board.currentUserRole === 'owner' || board.currentUserRole === 'admin')
        }
        onSave={board.updateBoardSettings}
        onDelete={board.deleteBoard}
      />

      {/* Workspace Team & Invitations */}
      <WorkspaceMembersModal
        open={membersModalOpen}
        onOpenChange={setMembersModalOpen}
        workspace={board.currentWorkspace}
        members={board.members}
        invitations={board.invitations}
        currentUserRole={board.currentUserRole}
        onInvite={board.inviteCollaborator}
        onRevokeInvite={board.revokeInvitation}
        onRemoveMember={board.removeMember}
      />

      {/* Profile Settings */}
      <ProfileModal open={profileModalOpen} onOpenChange={setProfileModalOpen} />

      {/* Create Workspace / Board */}
      <CreateEntityModal
        open={Boolean(createEntityMode)}
        onOpenChange={(open) => {
          if (!open) setCreateEntityMode(null);
        }}
        mode={createEntityMode ?? 'board'}
        onSubmit={async (name, description) => {
          if (createEntityMode === 'workspace') {
            await board.createWorkspace(name);
          } else {
            await board.createBoard(name, description);
          }
        }}
      />

      {/* Six-Second Undo Toast */}
      <UndoToast
        actions={board.undoQueue}
        onUndo={(id) => void board.handleUndo(id)}
        onDismiss={board.dismissUndo}
      />
    </div>
  );
}
