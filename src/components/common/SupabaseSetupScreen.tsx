import { Database, Layers, Terminal } from 'lucide-react';

export function SupabaseSetupScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 board-mesh-bg">
      <div className="w-full max-w-xl rounded-3xl glass-panel p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white shadow-lg shadow-indigo-500/30">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Connect Strata to Supabase</h1>
            <p className="text-xs text-muted-foreground">
              Environment variables are required to enable authentication, database &amp; real-time sync
            </p>
          </div>
        </div>

        <div className="space-y-4 text-sm text-muted-foreground">
          <div className="rounded-2xl border border-border/70 bg-muted/25 p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-foreground text-xs uppercase tracking-wider">
              <Database className="h-4 w-4 text-primary" />
              1. Run SQL Migrations in Supabase
            </div>
            <p className="text-xs leading-relaxed">
              Open your Supabase project&apos;s SQL Editor and run{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                supabase/migrations/001_initial_schema.sql
              </code>{' '}
              followed by{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                supabase/migrations/002_activity_triggers.sql
              </code>
              .
            </p>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/25 p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-foreground text-xs uppercase tracking-wider">
              <Terminal className="h-4 w-4 text-primary" />
              2. Configure .env
            </div>
            <p className="text-xs leading-relaxed">
              Copy <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">.env.example</code>{' '}
              to <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">.env</code>{' '}
              and set your project credentials:
            </p>
            <pre className="rounded-xl bg-black/40 border border-white/10 p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">
{`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key`}
            </pre>
            <p className="text-[11px]">
              Restart the Vite dev server after creating <code className="font-mono">.env</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
