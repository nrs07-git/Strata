# Strata — Real-Time Collaborative Kanban Board

A production-ready, full-stack Kanban board built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **shadcn/ui**, **dnd-kit**, **Framer Motion**, and **Supabase** (Auth, PostgreSQL, Row Level Security, Database Triggers, and WebSocket Realtime).

## Key Features

- **Real-Time Collaboration**: Instant synchronization across connected clients via Supabase Realtime (`postgres_changes` on cards, columns, boards, comments, workspace members, and activity logs) with optimistic updates, reconciliation, and connection status monitoring.
- **Advanced Drag-and-Drop**: Smooth card reordering within columns, cross-column moves, and horizontal column reordering powered by `@dnd-kit/core` and `@dnd-kit/sortable`.
- **Six-Second Undo System**:
  - **Undo Delete**: Cards are hidden locally for 6 seconds with a live glassmorphic countdown toast before permanent PostgreSQL deletion (with `pagehide` keepalive flush safety).
  - **Undo Drag-and-Drop**: Restores the card's exact previous column, position, and progress status and syncs back to Supabase.
- **Automated PostgreSQL Activity History**: Database triggers (`002_activity_triggers.sql`) automatically log card creation, updates, column moves, deletions, and column creations/renames/deletions into `activity_logs`, streamed live to the toggleable right-side Activity Drawer (latest 20 events).
- **Work-In-Progress (WIP) Limits**: Configurable per-column WIP limits with live warning indicators, red glow styling when exceeded, and optional strict enforcement per board.
- **Smart Deadline Indicators**: Timezone-aware local deadline monitoring (`Overdue` in red with glow, `Due Today` in orange with glow, `Upcoming` muted date) that refreshes automatically without page reload and clears warnings when status is `Done`.
- **Performance Optimized**: Granular card-by-ID state, `React.memo` on cards and columns, `useCallback`/`useMemo`, and `@tanstack/react-virtual` virtualization for columns with > 50 cards.
- **Team Collaboration & Auth**: Email/password sign up, sign in, password reset, profile management, multi-workspace & multi-board support, role-based access (`owner`, `admin`, `member`, `viewer`), shareable workspace invitations (`/invite/:token`), and real-time card comments.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), Framer Motion, Lucide React, Sonner, date-fns
- **Drag & Drop**: `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- **Backend & Realtime**: Supabase (PostgreSQL, Auth, Realtime Channels, RLS, PL/pgSQL Triggers)

## Project Structure

```text
├── supabase/migrations/
│   ├── 001_initial_schema.sql      # Tables, indexes, RLS policies, RPCs & Realtime publication
│   └── 002_activity_triggers.sql   # Automated PostgreSQL triggers for activity_logs
├── src/
│   ├── components/
│   │   ├── activity/               # ActivityDrawer, ActivityItem
│   │   ├── common/                 # ConnectionStatus, FilterMenu, SearchBar, UndoToast, UserAvatar
│   │   ├── kanban/                 # KanbanBoard, KanbanColumn, KanbanCard, CardModal, AddCardDialog, ColumnSettings, WIPIndicator, DeadlineBadge
│   │   ├── layout/                 # Navbar
│   │   ├── modals/                 # BoardSettingsModal, WorkspaceMembersModal, ProfileModal, CreateEntityModal
│   │   └── ui/                     # shadcn/ui primitives
│   ├── contexts/                   # AuthContext, ThemeContext
│   ├── hooks/                      # useBoard, useRealtime, useUndo, useActivity, useDeadline
│   ├── lib/                        # supabase.ts, utils.ts
│   ├── pages/                      # Dashboard, Login, Signup, ForgotPassword, ResetPassword, InviteAccept
│   └── types/                      # database.ts, kanban.ts
├── .env.example
└── package.json
```

## Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. In the **Supabase SQL Editor**, run the migration files in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_activity_triggers.sql`
3. Under **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:5173` (or your production URL).
   - Add `http://localhost:5173/reset-password` and `http://localhost:5173/**` to **Redirect URLs**.
4. Copy your **Project URL** and **anon public key** from **Project Settings → API**.

## Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# 3. Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), create an account, and Strata will automatically provision a starter workspace and board with Backlog, To Do, In Progress, In Review, and Done columns.

## Production Build

```bash
npm run build
npm run preview
```

## Deploying to Vercel

This repository includes a `vercel.json` configured for Vite SPA routing and security headers.

1. Push the project to GitHub/GitLab/Bitbucket (or run `npx vercel` directly from the project folder).
2. In Vercel **Project Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy with build command `npm run build` and output directory `dist`.
4. In **Supabase → Authentication → URL Configuration**, set **Site URL** to your Vercel domain (e.g. `https://your-app.vercel.app`) and add `https://your-app.vercel.app/**` and `https://your-app.vercel.app/reset-password` to **Redirect URLs**.
