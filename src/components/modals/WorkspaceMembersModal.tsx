import React, { useState } from 'react';
import { Check, Copy, MailPlus, Shield, Trash2, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/AuthContext';
import type {
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceRole,
} from '@/types/database';
import { UserAvatar } from '../common/UserAvatar';

interface WorkspaceMembersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: Workspace | null;
  members: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
  currentUserRole: WorkspaceRole | null;
  onInvite: (
    email: string,
    role: Exclude<WorkspaceRole, 'owner'>
  ) => Promise<WorkspaceInvitation | null>;
  onRevokeInvite: (id: string) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
}

export function WorkspaceMembersModal({
  open,
  onOpenChange,
  workspace,
  members,
  invitations,
  currentUserRole,
  onInvite,
  onRevokeInvite,
  onRemoveMember,
}: WorkspaceMembersModalProps) {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Exclude<WorkspaceRole, 'owner'>>('member');
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isAdmin = currentUserRole === 'owner' || currentUserRole === 'admin';

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const inv = await onInvite(email, role);
      if (inv) {
        setEmail('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyInviteLink = async (inv: WorkspaceInvitation) => {
    const link = `${window.location.origin}/invite/${inv.token}`;
    await navigator.clipboard.writeText(link);
    setCopiedId(inv.id);
    toast.success('Invite link copied to clipboard');
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto kanban-scroll">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            {workspace?.name ?? 'Workspace'} Team
          </DialogTitle>
          <DialogDescription>
            Invite collaborators by email or share an invite link to collaborate in real time.
          </DialogDescription>
        </DialogHeader>

        {isAdmin && (
          <form onSubmit={handleInvite} className="space-y-2.5 pt-2">
            <label className="text-xs font-medium text-muted-foreground">
              Invite Collaborator
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@company.com"
                required
                className="flex-1"
              />
              <Select
                value={role}
                onValueChange={(v) => setRole(v as Exclude<WorkspaceRole, 'owner'>)}
              >
                <SelectTrigger className="w-full sm:w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
              <Button type="submit" disabled={submitting || !email.trim()}>
                <MailPlus className="h-4 w-4" />
                Invite
              </Button>
            </div>
          </form>
        )}

        <Separator />

        {/* Members List */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Members ({members.length})
          </h4>
          <div className="space-y-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar profile={m.profile} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {m.profile?.username || 'Member'}
                      {m.user_id === user?.id && (
                        <span className="ml-1.5 text-[11px] text-muted-foreground">(you)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {m.profile?.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/50 px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                    <Shield className="h-3 w-3 text-primary" />
                    {m.role}
                  </span>
                  {isAdmin && m.role !== 'owner' && m.user_id !== user?.id && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => void onRemoveMember(m.id)}
                      className="text-muted-foreground hover:text-rose-500"
                      title="Remove member"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Invitations */}
        {invitations.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Invitations ({invitations.length})
              </h4>
              <div className="space-y-2">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border/70 bg-muted/15 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{inv.email}</p>
                      <p className="text-[11px] text-muted-foreground capitalize">
                        Role: {inv.role}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={() => void copyInviteLink(inv)}
                      >
                        {copiedId === inv.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy Link
                      </Button>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => void onRevokeInvite(inv.id)}
                          className="text-muted-foreground hover:text-rose-500"
                          title="Revoke invitation"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
