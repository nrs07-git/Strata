-- ============================================================================
-- Strata Kanban — Initial Database Schema, RLS Policies, RPCs & Realtime
-- ============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- User profiles (mirrors auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Workspaces
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Workspace members
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

-- Workspace invitations
create table if not exists public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  invited_by uuid not null references public.profiles(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);

-- Boards
create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  label_presets jsonb not null default '[
    {"id": "lbl-design", "name": "Design", "color": "#8b5cf6"},
    {"id": "lbl-frontend", "name": "Frontend", "color": "#3b82f6"},
    {"id": "lbl-backend", "name": "Backend", "color": "#10b981"},
    {"id": "lbl-bug", "name": "Bug", "color": "#ef4444"},
    {"id": "lbl-feature", "name": "Feature", "color": "#f59e0b"},
    {"id": "lbl-docs", "name": "Docs", "color": "#ec4899"}
  ]'::jsonb,
  strict_wip boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Columns
create table if not exists public.columns (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  position double precision not null default 0,
  wip_limit integer check (wip_limit is null or wip_limit > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cards
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  column_id uuid not null references public.columns(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'todo' check (status in ('backlog', 'todo', 'in_progress', 'in_review', 'done')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date timestamptz,
  position double precision not null default 0,
  labels jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Card Comments
create table if not exists public.card_comments (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Activity Logs (populated automatically via PostgreSQL triggers)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('created', 'updated', 'deleted', 'moved', 'renamed')),
  entity_type text not null check (entity_type in ('card', 'column')),
  entity_id uuid not null,
  entity_name text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_workspace_members_user on public.workspace_members(user_id);
create index if not exists idx_workspace_members_workspace on public.workspace_members(workspace_id);
create index if not exists idx_workspace_invitations_email on public.workspace_invitations(lower(email));
create index if not exists idx_workspace_invitations_token on public.workspace_invitations(token);
create index if not exists idx_boards_workspace on public.boards(workspace_id);
create index if not exists idx_columns_board_position on public.columns(board_id, position);
create index if not exists idx_cards_board on public.cards(board_id);
create index if not exists idx_cards_column_position on public.cards(column_id, position);
create index if not exists idx_cards_assignee on public.cards(assignee_id);
create index if not exists idx_cards_due_date on public.cards(due_date) where due_date is not null;
create index if not exists idx_card_comments_card on public.card_comments(card_id, created_at);
create index if not exists idx_activity_logs_board_created on public.activity_logs(board_id, created_at desc);

-- ============================================================================
-- 3. UPDATED_AT TRIGGER FUNCTION
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_workspaces_updated_at on public.workspaces;
create trigger trg_workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

drop trigger if exists trg_boards_updated_at on public.boards;
create trigger trg_boards_updated_at
  before update on public.boards
  for each row execute function public.set_updated_at();

drop trigger if exists trg_columns_updated_at on public.columns;
create trigger trg_columns_updated_at
  before update on public.columns
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cards_updated_at on public.cards;
create trigger trg_cards_updated_at
  before update on public.cards
  for each row execute function public.set_updated_at();

drop trigger if exists trg_card_comments_updated_at on public.card_comments;
create trigger trg_card_comments_updated_at
  before update on public.card_comments
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. AUTH PROFILE SYNC & WORKSPACE OWNER MEMBERSHIP TRIGGERS
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  v_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (id, email, username, avatar_url)
  values (
    new.id,
    new.email,
    v_username,
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  )
  on conflict (id) do update
    set email = excluded.email,
        username = coalesce(nullif(public.profiles.username, ''), excluded.username);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_new_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_workspace_add_owner on public.workspaces;
create trigger trg_workspace_add_owner
  after insert on public.workspaces
  for each row execute function public.handle_new_workspace();

-- ============================================================================
-- 5. RLS SECURITY DEFINER HELPERS (Prevent Policy Recursion)
-- ============================================================================

create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members
    where workspace_id = p_workspace_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_workspace_admin(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members
    where workspace_id = p_workspace_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.can_access_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.boards b
    join public.workspace_members wm on wm.workspace_id = b.workspace_id
    where b.id = p_board_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.can_edit_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.boards b
    join public.workspace_members wm on wm.workspace_id = b.workspace_id
    where b.id = p_board_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin', 'member')
  );
$$;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.boards enable row level security;
alter table public.columns enable row level security;
alter table public.cards enable row level security;
alter table public.card_comments enable row level security;
alter table public.activity_logs enable row level security;

-- Profiles: authenticated users can view profiles of collaborators & search users; edit own profile
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Workspaces
drop policy if exists "Workspace members can view workspaces" on public.workspaces;
create policy "Workspace members can view workspaces"
  on public.workspaces for select
  to authenticated
  using (public.is_workspace_member(id) or owner_id = auth.uid());

drop policy if exists "Authenticated users can create workspaces" on public.workspaces;
create policy "Authenticated users can create workspaces"
  on public.workspaces for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Workspace admins can update workspaces" on public.workspaces;
create policy "Workspace admins can update workspaces"
  on public.workspaces for update
  to authenticated
  using (public.is_workspace_admin(id))
  with check (public.is_workspace_admin(id));

drop policy if exists "Workspace owners can delete workspaces" on public.workspaces;
create policy "Workspace owners can delete workspaces"
  on public.workspaces for delete
  to authenticated
  using (owner_id = auth.uid());

-- Workspace Members
drop policy if exists "Members can view workspace membership" on public.workspace_members;
create policy "Members can view workspace membership"
  on public.workspace_members for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Admins can add workspace members" on public.workspace_members;
create policy "Admins can add workspace members"
  on public.workspace_members for insert
  to authenticated
  with check (public.is_workspace_admin(workspace_id));

drop policy if exists "Admins can update member roles" on public.workspace_members;
create policy "Admins can update member roles"
  on public.workspace_members for update
  to authenticated
  using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

drop policy if exists "Admins or self can remove workspace members" on public.workspace_members;
create policy "Admins or self can remove workspace members"
  on public.workspace_members for delete
  to authenticated
  using (public.is_workspace_admin(workspace_id) or user_id = auth.uid());

-- Workspace Invitations
drop policy if exists "Members and invitees can view invitations" on public.workspace_invitations;
create policy "Members and invitees can view invitations"
  on public.workspace_invitations for select
  to authenticated
  using (
    public.is_workspace_member(workspace_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Admins can create invitations" on public.workspace_invitations;
create policy "Admins can create invitations"
  on public.workspace_invitations for insert
  to authenticated
  with check (public.is_workspace_admin(workspace_id) and invited_by = auth.uid());

drop policy if exists "Admins can update invitations" on public.workspace_invitations;
create policy "Admins can update invitations"
  on public.workspace_invitations for update
  to authenticated
  using (public.is_workspace_admin(workspace_id));

drop policy if exists "Admins can delete invitations" on public.workspace_invitations;
create policy "Admins can delete invitations"
  on public.workspace_invitations for delete
  to authenticated
  using (public.is_workspace_admin(workspace_id));

-- Boards
drop policy if exists "Members can view boards" on public.boards;
create policy "Members can view boards"
  on public.boards for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Members can create boards" on public.boards;
create policy "Members can create boards"
  on public.boards for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = boards.workspace_id
        and wm.user_id = auth.uid()
        and wm.role in ('owner', 'admin', 'member')
    )
  );

drop policy if exists "Members can update boards" on public.boards;
create policy "Members can update boards"
  on public.boards for update
  to authenticated
  using (public.can_edit_board(id))
  with check (public.can_edit_board(id));

drop policy if exists "Admins can delete boards" on public.boards;
create policy "Admins can delete boards"
  on public.boards for delete
  to authenticated
  using (public.is_workspace_admin(workspace_id));

-- Columns
drop policy if exists "Members can view columns" on public.columns;
create policy "Members can view columns"
  on public.columns for select
  to authenticated
  using (public.can_access_board(board_id));

drop policy if exists "Editors can create columns" on public.columns;
create policy "Editors can create columns"
  on public.columns for insert
  to authenticated
  with check (public.can_edit_board(board_id));

drop policy if exists "Editors can update columns" on public.columns;
create policy "Editors can update columns"
  on public.columns for update
  to authenticated
  using (public.can_edit_board(board_id))
  with check (public.can_edit_board(board_id));

drop policy if exists "Editors can delete columns" on public.columns;
create policy "Editors can delete columns"
  on public.columns for delete
  to authenticated
  using (public.can_edit_board(board_id));

-- Cards
drop policy if exists "Members can view cards" on public.cards;
create policy "Members can view cards"
  on public.cards for select
  to authenticated
  using (public.can_access_board(board_id));

drop policy if exists "Editors can create cards" on public.cards;
create policy "Editors can create cards"
  on public.cards for insert
  to authenticated
  with check (public.can_edit_board(board_id));

drop policy if exists "Editors can update cards" on public.cards;
create policy "Editors can update cards"
  on public.cards for update
  to authenticated
  using (public.can_edit_board(board_id))
  with check (public.can_edit_board(board_id));

drop policy if exists "Editors can delete cards" on public.cards;
create policy "Editors can delete cards"
  on public.cards for delete
  to authenticated
  using (public.can_edit_board(board_id));

-- Card Comments
drop policy if exists "Members can view card comments" on public.card_comments;
create policy "Members can view card comments"
  on public.card_comments for select
  to authenticated
  using (public.can_access_board(board_id));

drop policy if exists "Editors can create card comments" on public.card_comments;
create policy "Editors can create card comments"
  on public.card_comments for insert
  to authenticated
  with check (public.can_edit_board(board_id) and user_id = auth.uid());

drop policy if exists "Authors can update own comments" on public.card_comments;
create policy "Authors can update own comments"
  on public.card_comments for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Authors or admins can delete comments" on public.card_comments;
create policy "Authors or admins can delete comments"
  on public.card_comments for delete
  to authenticated
  using (user_id = auth.uid() or public.can_edit_board(board_id));

-- Activity Logs
drop policy if exists "Members can view activity logs" on public.activity_logs;
create policy "Members can view activity logs"
  on public.activity_logs for select
  to authenticated
  using (public.can_access_board(board_id));

-- ============================================================================
-- 7. RPC HELPERS FOR WORKSPACE INVITATIONS & DEFAULT BOARD SETUP
-- ============================================================================

-- Accept an invitation by token safely
create or replace function public.accept_workspace_invitation(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv public.workspace_invitations%rowtype;
  v_user_id uuid := auth.uid();
  v_user_email text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_user_email := auth.jwt() ->> 'email';

  select * into v_inv
  from public.workspace_invitations
  where token = p_token
    and status = 'pending'
    and expires_at > now();

  if not found then
    raise exception 'Invitation is invalid or has expired';
  end if;

  if lower(v_inv.email) <> lower(coalesce(v_user_email, '')) then
    raise exception 'This invitation was sent to a different email address (%)', v_inv.email;
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_inv.workspace_id, v_user_id, v_inv.role)
  on conflict (workspace_id, user_id) do nothing;

  update public.workspace_invitations
  set status = 'accepted'
  where id = v_inv.id;

  return v_inv.workspace_id;
end;
$$;

-- Create a default board with standard 5 columns (Backlog, To Do, In Progress, In Review, Done)
create or replace function public.create_board_with_defaults(
  p_workspace_id uuid,
  p_title text,
  p_description text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_board_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id
      and user_id = auth.uid()
      and role in ('owner', 'admin', 'member')
  ) then
    raise exception 'Not authorized to create boards in this workspace';
  end if;

  insert into public.boards (workspace_id, title, description)
  values (p_workspace_id, trim(p_title), coalesce(p_description, ''))
  returning id into v_board_id;

  insert into public.columns (board_id, title, position, wip_limit)
  values
    (v_board_id, 'Backlog', 1000, null),
    (v_board_id, 'To Do', 2000, 10),
    (v_board_id, 'In Progress', 3000, 5),
    (v_board_id, 'In Review', 4000, 3),
    (v_board_id, 'Done', 5000, null);

  return v_board_id;
end;
$$;

-- Preview an invitation safely by token (for /invite/:token route)
create or replace function public.get_invitation_preview(p_token uuid)
returns table (
  workspace_id uuid,
  workspace_name text,
  email text,
  role text,
  status text,
  expires_at timestamptz,
  inviter_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    wi.workspace_id,
    w.name as workspace_name,
    wi.email,
    wi.role,
    wi.status,
    wi.expires_at,
    coalesce(p.username, 'A teammate') as inviter_name
  from public.workspace_invitations wi
  join public.workspaces w on w.id = wi.workspace_id
  left join public.profiles p on p.id = wi.invited_by
  where wi.token = p_token;
$$;

-- Idempotent onboarding: create starter workspace + board if user has none
create or replace function public.bootstrap_user_workspace()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
  v_board_id uuid;
  v_col_backlog uuid;
  v_col_todo uuid;
  v_col_progress uuid;
  v_col_review uuid;
  v_col_done uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Ensure profile exists even if user signed up before migrations ran
  insert into public.profiles (id, email, username, avatar_url)
  values (
    v_user_id,
    auth.jwt() ->> 'email',
    coalesce(
      nullif(trim(auth.jwt() -> 'user_metadata' ->> 'username'), ''),
      nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''),
      nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), ''),
      'User'
    ),
    nullif(trim(auth.jwt() -> 'user_metadata' ->> 'avatar_url'), '')
  )
  on conflict (id) do nothing;

  select wm.workspace_id into v_workspace_id
  from public.workspace_members wm
  where wm.user_id = v_user_id
  order by wm.created_at asc
  limit 1;

  if v_workspace_id is not null then
    return v_workspace_id;
  end if;

  insert into public.workspaces (name, owner_id)
  values ('Personal Workspace', v_user_id)
  returning id into v_workspace_id;

  insert into public.boards (workspace_id, title, description)
  values (v_workspace_id, 'Product Roadmap', 'Track sprints, launches, and engineering priorities in real time.')
  returning id into v_board_id;

  insert into public.columns (board_id, title, position, wip_limit)
  values (v_board_id, 'Backlog', 1000, null) returning id into v_col_backlog;

  insert into public.columns (board_id, title, position, wip_limit)
  values (v_board_id, 'To Do', 2000, 10) returning id into v_col_todo;

  insert into public.columns (board_id, title, position, wip_limit)
  values (v_board_id, 'In Progress', 3000, 5) returning id into v_col_progress;

  insert into public.columns (board_id, title, position, wip_limit)
  values (v_board_id, 'In Review', 4000, 3) returning id into v_col_review;

  insert into public.columns (board_id, title, position, wip_limit)
  values (v_board_id, 'Done', 5000, null) returning id into v_col_done;

  insert into public.cards (
    board_id, column_id, title, description, priority, status, assignee_id, due_date, position, labels, created_by
  )
  values
    (
      v_board_id, v_col_backlog,
      'Design system token audit',
      'Standardize surface elevation, glassmorphism blur layers, and semantic contrast tokens across dark and light modes.',
      'low', 'backlog', v_user_id, now() + interval '5 days', 1000,
      '[{"id":"lbl-design","name":"Design","color":"#8b5cf6"}]'::jsonb,
      v_user_id
    ),
    (
      v_board_id, v_col_todo,
      'Implement webhook event retries',
      'Add exponential backoff and dead-letter queue visibility for outgoing workspace webhooks.',
      'high', 'todo', v_user_id, now() + interval '2 days', 1000,
      '[{"id":"lbl-backend","name":"Backend","color":"#10b981"},{"id":"lbl-feature","name":"Feature","color":"#f59e0b"}]'::jsonb,
      v_user_id
    ),
    (
      v_board_id, v_col_progress,
      'Real-time collaborative cursor & board sync',
      'Verify WebSocket reconnection handling, optimistic reconciliation, and six-second undo safety across tabs.',
      'urgent', 'in_progress', v_user_id, now(), 1000,
      '[{"id":"lbl-frontend","name":"Frontend","color":"#3b82f6"},{"id":"lbl-feature","name":"Feature","color":"#f59e0b"}]'::jsonb,
      v_user_id
    ),
    (
      v_board_id, v_col_review,
      'Fix mobile drawer scroll lock',
      'Ensure activity drawer and card modal restore body scroll position cleanly on iOS Safari.',
      'medium', 'in_review', v_user_id, now() + interval '1 day', 1000,
      '[{"id":"lbl-bug","name":"Bug","color":"#ef4444"}]'::jsonb,
      v_user_id
    ),
    (
      v_board_id, v_col_done,
      'PostgreSQL activity triggers & RLS policies',
      'Automated audit logging for card and column mutations secured with workspace-level row security.',
      'high', 'done', v_user_id, now() - interval '1 day', 1000,
      '[{"id":"lbl-backend","name":"Backend","color":"#10b981"},{"id":"lbl-docs","name":"Docs","color":"#ec4899"}]'::jsonb,
      v_user_id
    );

  return v_workspace_id;
end;
$$;

-- ============================================================================
-- 8. ENABLE REALTIME
-- ============================================================================

alter table public.boards replica identity full;
alter table public.columns replica identity full;
alter table public.cards replica identity full;
alter table public.card_comments replica identity full;
alter table public.activity_logs replica identity full;
alter table public.workspace_members replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'boards'
  ) then
    alter publication supabase_realtime add table public.boards;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'columns'
  ) then
    alter publication supabase_realtime add table public.columns;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cards'
  ) then
    alter publication supabase_realtime add table public.cards;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'card_comments'
  ) then
    alter publication supabase_realtime add table public.card_comments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activity_logs'
  ) then
    alter publication supabase_realtime add table public.activity_logs;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'workspace_members'
  ) then
    alter publication supabase_realtime add table public.workspace_members;
  end if;
end $$;

-- ============================================================================
-- 9. ROLE GRANTS (Required alongside RLS policies)
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.workspace_invitations to authenticated;
grant select, insert, update, delete on public.boards to authenticated;
grant select, insert, update, delete on public.columns to authenticated;
grant select, insert, update, delete on public.cards to authenticated;
grant select, insert, update, delete on public.card_comments to authenticated;
grant select on public.activity_logs to authenticated;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.is_workspace_admin(uuid) to authenticated;
grant execute on function public.can_access_board(uuid) to authenticated;
grant execute on function public.can_edit_board(uuid) to authenticated;
grant execute on function public.accept_workspace_invitation(uuid) to authenticated;
grant execute on function public.create_board_with_defaults(uuid, text, text) to authenticated;
grant execute on function public.bootstrap_user_workspace() to authenticated;
grant execute on function public.get_invitation_preview(uuid) to anon, authenticated;
