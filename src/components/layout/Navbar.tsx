import React from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  FolderKanban,
  Layers,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import type {
  Board,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
} from '@/types/database';
import type { BoardFilters, RealtimeConnectionStatus } from '@/types/kanban';
import { ConnectionStatus } from '../common/ConnectionStatus';
import { FilterMenu } from '../common/FilterMenu';
import { SearchBar } from '../common/SearchBar';
import { UserAvatar } from '../common/UserAvatar';

interface NavbarProps {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  boards: Board[];
  currentBoard: Board | null;
  members: WorkspaceMember[];
  pendingUserInvites: Array<WorkspaceInvitation & { workspace_name?: string }>;
  filters: BoardFilters;
  onFiltersChange: (next: BoardFilters) => void;
  connectionStatus: RealtimeConnectionStatus;
  onReconnect: () => void;
  activityOpen: boolean;
  onToggleActivity: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectBoard: (boardId: string) => void;
  onOpenCreateWorkspace: () => void;
  onOpenCreateBoard: () => void;
  onOpenBoardSettings: () => void;
  onOpenMembersModal: () => void;
  onOpenProfileModal: () => void;
  onAcceptInviteToken: (token: string) => Promise<unknown>;
}

export const Navbar = React.memo(function Navbar({
  workspaces,
  currentWorkspace,
  boards,
  currentBoard,
  members,
  pendingUserInvites,
  filters,
  onFiltersChange,
  connectionStatus,
  onReconnect,
  activityOpen,
  onToggleActivity,
  onSelectWorkspace,
  onSelectBoard,
  onOpenCreateWorkspace,
  onOpenCreateBoard,
  onOpenBoardSettings,
  onOpenMembersModal,
  onOpenProfileModal,
  onAcceptInviteToken,
}: NavbarProps) {
  const { profile, user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-card/75 dark:bg-background/75 backdrop-blur-2xl">
      <div className="flex h-14 items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-5">
        {/* Left: Logo + Workspace Selector + Board Selector */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white shadow-md shadow-indigo-500/25">
              <Layers className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <span className="hidden xl:inline text-sm font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              Strata
            </span>
          </div>

          <span className="hidden sm:inline text-muted-foreground/40">/</span>

          {/* Workspace Selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 sm:h-8 gap-1 sm:gap-1.5 px-1.5 sm:px-2 min-w-0 max-w-[66px] sm:max-w-[175px]"
              >
                <span className="truncate text-[11px] sm:text-xs font-medium">
                  {currentWorkspace?.name ?? 'Workspace'}
                </span>
                {pendingUserInvites.length > 0 && (
                  <span className="h-2 w-2 rounded-full bg-indigo-500 shrink-0" />
                )}
                <ChevronDown className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
              {workspaces.map((ws) => (
                <DropdownMenuItem
                  key={ws.id}
                  onClick={() => onSelectWorkspace(ws.id)}
                  className="justify-between"
                >
                  <span className="truncate">{ws.name}</span>
                  {ws.id === currentWorkspace?.id && <Check className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onOpenMembersModal}>
                <Users className="h-3.5 w-3.5" />
                Team &amp; Invitations
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenCreateWorkspace}>
                <Plus className="h-3.5 w-3.5" />
                New Workspace
              </DropdownMenuItem>

              {pendingUserInvites.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-indigo-400">
                    Pending Invitations
                  </DropdownMenuLabel>
                  {pendingUserInvites.map((inv) => (
                    <DropdownMenuItem
                      key={inv.id}
                      onClick={() => void onAcceptInviteToken(inv.token)}
                      className="justify-between text-xs"
                    >
                      <span className="truncate">
                        Join {inv.workspace_name || 'Workspace'}
                      </span>
                      <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Accept
                      </span>
                    </DropdownMenuItem>
                  ))}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <span className="hidden sm:inline text-muted-foreground/40">/</span>

          {/* Board Selector & Title */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="glass"
                size="sm"
                className="h-7 sm:h-8 gap-1 sm:gap-1.5 px-2 sm:px-2.5 min-w-0 max-w-[105px] sm:max-w-[210px]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="truncate text-[11px] sm:text-xs font-semibold">
                  {currentBoard?.title ?? 'Select Board'}
                </span>
                <ChevronDown className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              <DropdownMenuLabel>Boards</DropdownMenuLabel>
              {boards.map((b) => (
                <DropdownMenuItem
                  key={b.id}
                  onClick={() => onSelectBoard(b.id)}
                  className="justify-between"
                >
                  <span className="truncate">{b.title}</span>
                  {b.id === currentBoard?.id && <Check className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onOpenCreateBoard}>
                <Plus className="h-3.5 w-3.5" />
                New Board
              </DropdownMenuItem>
              {currentBoard && (
                <DropdownMenuItem onClick={onOpenBoardSettings}>
                  <Settings className="h-3.5 w-3.5" />
                  Board Settings
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Desktop Search Bar */}
          <div className="hidden md:block w-52 lg:w-64">
            <SearchBar
              value={filters.search}
              onChange={(search) => onFiltersChange({ ...filters, search })}
            />
          </div>

          {/* Mobile Compact Search Icon Button */}
          <div className="md:hidden">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="glass"
                  size="sm"
                  className={cn(
                    'relative h-7 w-7 p-0 sm:h-8 sm:w-8',
                    filters.search.trim() && 'border-primary/50 bg-primary/15 text-primary'
                  )}
                  aria-label="Search cards"
                >
                  <Search className="h-3.5 w-3.5" />
                  {filters.search.trim() && (
                    <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[calc(100vw-1.5rem)] max-w-sm p-3">
                <SearchBar
                  value={filters.search}
                  onChange={(search) => onFiltersChange({ ...filters, search })}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <FilterMenu
            filters={filters}
            onChange={onFiltersChange}
            members={members}
            labelPresets={currentBoard?.label_presets ?? []}
          />

          <ConnectionStatus status={connectionStatus} onReconnect={onReconnect} />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={activityOpen ? 'default' : 'glass'}
                size="sm"
                onClick={onToggleActivity}
                className="h-7 w-7 p-0 sm:h-8 sm:w-8 lg:w-auto lg:gap-1.5 lg:px-2.5 text-xs shrink-0"
                aria-label="Toggle activity history"
              >
                <Activity className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Activity</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle activity history drawer</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleTheme}
                className="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" />
                ) : (
                  <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-indigo-600" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Switch to {theme === 'dark' ? 'light' : 'dark'} mode
            </TooltipContent>
          </Tooltip>

          {/* Profile Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  'rounded-full p-0.5 transition-all hover:ring-2 hover:ring-primary/50 focus:outline-none focus:ring-2 focus:ring-primary'
                )}
                aria-label="User menu"
              >
                <UserAvatar profile={profile} size="md" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2.5 py-2">
                <p className="text-sm font-semibold truncate">
                  {profile?.username || 'User'}
                </p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onOpenProfileModal}>
                <User className="h-3.5 w-3.5" />
                Profile Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenMembersModal}>
                <Users className="h-3.5 w-3.5" />
                Workspace Team
              </DropdownMenuItem>
              {currentBoard && (
                <DropdownMenuItem onClick={onOpenBoardSettings}>
                  <Settings className="h-3.5 w-3.5" />
                  Board Settings
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => void signOut()}
                className="text-rose-500 focus:text-rose-500 focus:bg-rose-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
});
