import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Layers, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

interface InvitationPreview {
  workspace_id: string;
  workspace_name: string;
  email: string;
  role: string;
  status: string;
  expires_at: string;
  inviter_name: string;
}

export default function InviteAccept() {
  const { token } = useParams<{ token: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid invitation token.');
      setLoading(false);
      return;
    }

    supabase
      .rpc('get_invitation_preview', { p_token: token })
      .then(({ data, error: rpcErr }) => {
        if (rpcErr || !data || data.length === 0) {
          setError('Invitation not found or has expired.');
        } else {
          setPreview(data[0] as InvitationPreview);
        }
        setLoading(false);
      });
  }, [token]);

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    try {
      const { data: wsId, error: accErr } = await supabase.rpc('accept_workspace_invitation', {
        p_token: token,
      });
      if (accErr) {
        toast.error('Failed to join workspace', { description: accErr.message });
        setError(accErr.message);
        return;
      }
      if (wsId) {
        window.localStorage.setItem('strata-last-workspace', String(wsId));
      }
      toast.success(`Joined ${preview?.workspace_name ?? 'workspace'}!`);
      navigate('/', { replace: true });
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 board-mesh-bg">
      <div className="w-full max-w-md rounded-3xl glass-panel p-8 space-y-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white shadow-lg shadow-indigo-500/30 mx-auto">
          <Layers className="h-6 w-6" />
        </div>

        {loading || authLoading ? (
          <div className="py-6 flex flex-col items-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading invitation...</p>
          </div>
        ) : error ? (
          <div className="space-y-4">
            <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
            <h1 className="text-xl font-bold">Invitation Unavailable</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button asChild className="w-full">
              <Link to="/">Go to Dashboard</Link>
            </Button>
          </div>
        ) : preview ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <h1 className="text-xl font-bold">
                Join {preview.workspace_name}
              </h1>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{preview.inviter_name}</span> invited{' '}
                <span className="font-medium text-foreground">{preview.email}</span> as{' '}
                <span className="capitalize font-medium text-primary">{preview.role}</span>.
              </p>
            </div>

            {preview.status !== 'pending' ? (
              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2">
                <CheckCircle2 className="h-6 w-6 text-emerald-400 mx-auto" />
                <p className="text-xs text-muted-foreground">
                  This invitation is already {preview.status}.
                </p>
                <Button asChild className="w-full">
                  <Link to="/">Open Workspace</Link>
                </Button>
              </div>
            ) : user ? (
              <div className="space-y-3">
                <Button onClick={handleAccept} disabled={accepting} className="w-full h-10">
                  {accepting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Accept & Join Workspace'
                  )}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Signed in as <span className="text-foreground">{user.email}</span>
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <Button asChild className="w-full h-10">
                  <Link to="/login" state={{ from: `/invite/${token}` }}>
                    Sign In to Accept
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full h-10">
                  <Link to="/signup" state={{ from: `/invite/${token}` }}>
                    Create Account
                  </Link>
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
