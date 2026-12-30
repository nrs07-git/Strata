import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { ActivityLog, Profile } from '@/types/database';

interface UseActivityOptions {
  boardId: string | null;
  profilesById: Record<string, Profile>;
}

export function useActivity({ boardId, profilesById }: UseActivityOptions) {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const profilesRef = useRef(profilesById);

  useEffect(() => {
    profilesRef.current = profilesById;
  }, [profilesById]);

  const fetchActivities = useCallback(async () => {
    if (!boardId) {
      setActivities([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('activity_logs')
        .select('*, actor:profiles!activity_logs_user_id_fkey(*)')
        .eq('board_id', boardId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (fetchError) throw fetchError;
      setActivities((data ?? []) as ActivityLog[]);
    } catch (err) {
      console.error('Failed to fetch activity logs:', err);
      setError(err instanceof Error ? err.message : 'Failed to load activity');
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    void fetchActivities();
  }, [fetchActivities]);

  useEffect(() => {
    if (!boardId) return;

    const channel = supabase
      .channel(`activity:${boardId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs',
          filter: `board_id=eq.${boardId}`,
        },
        async (payload) => {
          const row = payload.new as ActivityLog;
          let actor: Profile | null = row.user_id ? profilesRef.current[row.user_id] ?? null : null;

          if (row.user_id && !actor) {
            const { data } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', row.user_id)
              .maybeSingle();
            if (data) actor = data as Profile;
          }

          setActivities((prev) => {
            if (prev.some((item) => item.id === row.id)) return prev;
            return [{ ...row, actor }, ...prev].slice(0, 20);
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [boardId]);

  return {
    activities,
    loading,
    error,
    refresh: fetchActivities,
  };
}
