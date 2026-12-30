export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type CardStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';
export type ActivityAction = 'created' | 'updated' | 'deleted' | 'moved' | 'renamed';
export type ActivityEntityType = 'card' | 'column';

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Profile {
  id: string;
  email: string | null;
  username: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  created_at: string;
  profile?: Profile;
}

export interface WorkspaceInvitation {
  id: string;
  workspace_id: string;
  email: string;
  role: Exclude<WorkspaceRole, 'owner'>;
  invited_by: string;
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  created_at: string;
  expires_at: string;
}

export interface Board {
  id: string;
  workspace_id: string;
  title: string;
  description: string;
  label_presets: Label[];
  strict_wip: boolean;
  created_at: string;
  updated_at: string;
}

export interface Column {
  id: string;
  board_id: string;
  title: string;
  position: number;
  wip_limit: number | null;
  created_at: string;
  updated_at: string;
}

export interface Card {
  id: string;
  board_id: string;
  column_id: string;
  title: string;
  description: string;
  priority: Priority;
  status: CardStatus;
  assignee_id: string | null;
  due_date: string | null;
  position: number;
  labels: Label[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CardComment {
  id: string;
  card_id: string;
  board_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface ActivityLog {
  id: string;
  board_id: string;
  user_id: string | null;
  action: ActivityAction;
  entity_type: ActivityEntityType;
  entity_id: string;
  entity_name: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
  actor?: Profile | null;
}
