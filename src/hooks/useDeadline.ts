import { useEffect, useMemo, useState } from 'react';
import { differenceInCalendarDays, format, isBefore, isToday, parseISO, startOfDay } from 'date-fns';
import type { CardStatus } from '@/types/database';

export type DeadlineState = 'none' | 'done' | 'overdue' | 'today' | 'upcoming';

export interface DeadlineInfo {
  state: DeadlineState;
  label: string;
  formattedDate: string;
  daysDelta: number | null;
}

export function computeDeadlineInfo(
  dueDateIso: string | null | undefined,
  status: CardStatus,
  now: Date
): DeadlineInfo {
  if (!dueDateIso) {
    return { state: 'none', label: '', formattedDate: '', daysDelta: null };
  }

  let parsed: Date;
  try {
    parsed = parseISO(dueDateIso);
    if (Number.isNaN(parsed.getTime())) {
      return { state: 'none', label: '', formattedDate: '', daysDelta: null };
    }
  } catch {
    return { state: 'none', label: '', formattedDate: '', daysDelta: null };
  }

  const formattedDate = format(parsed, 'MMM d');
  const todayStart = startOfDay(now);
  const dueStart = startOfDay(parsed);
  const daysDelta = differenceInCalendarDays(dueStart, todayStart);

  if (status === 'done') {
    return {
      state: 'done',
      label: formattedDate,
      formattedDate,
      daysDelta,
    };
  }

  if (isToday(parsed)) {
    return {
      state: 'today',
      label: 'Due Today',
      formattedDate,
      daysDelta: 0,
    };
  }

  if (isBefore(dueStart, todayStart)) {
    return {
      state: 'overdue',
      label: 'Overdue',
      formattedDate,
      daysDelta,
    };
  }

  return {
    state: 'upcoming',
    label: formattedDate,
    formattedDate,
    daysDelta,
  };
}

/**
 * Provides a shared, live-ticking `Date` reference that updates every 30s
 * and on window focus so deadline indicators stay accurate across midnight
 * without requiring a page reload.
 */
export function useLiveNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, intervalMs);
    const onFocus = () => tick();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs]);

  return now;
}

export function useDeadline(dueDateIso: string | null | undefined, status: CardStatus): DeadlineInfo {
  const now = useLiveNow();
  return useMemo(() => computeDeadlineInfo(dueDateIso, status, now), [dueDateIso, status, now]);
}
