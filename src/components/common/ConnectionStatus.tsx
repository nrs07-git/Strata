import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { RealtimeConnectionStatus } from '@/types/kanban';

interface ConnectionStatusProps {
  status: RealtimeConnectionStatus;
  onReconnect: () => void;
}

const STATUS_META: Record<
  RealtimeConnectionStatus,
  { label: string; dotClass: string; badgeClass: string; description: string }
> = {
  connected: {
    label: 'Live',
    dotClass: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]',
    badgeClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    description: 'Real-time WebSocket sync active',
  },
  connecting: {
    label: 'Connecting',
    dotClass: 'bg-amber-400 animate-pulse',
    badgeClass: 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400',
    description: 'Establishing real-time channel...',
  },
  reconnecting: {
    label: 'Reconnecting',
    dotClass: 'bg-orange-400 animate-ping',
    badgeClass: 'border-orange-500/25 bg-orange-500/10 text-orange-600 dark:text-orange-400',
    description: 'Connection interrupted, retrying...',
  },
  disconnected: {
    label: 'Offline',
    dotClass: 'bg-rose-500',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400',
    description: 'Real-time paused. Click to reconnect.',
  },
};

export const ConnectionStatus = React.memo(function ConnectionStatus({
  status,
  onReconnect,
}: ConnectionStatusProps) {
  const meta = STATUS_META[status];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={status !== 'connected' ? onReconnect : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all',
            meta.badgeClass,
            status !== 'connected' && 'cursor-pointer hover:opacity-85'
          )}
          aria-label={`Realtime status: ${meta.label}`}
        >
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className={cn('h-2 w-2 rounded-full', meta.dotClass)} />
          </span>
          <span className="hidden sm:inline">{meta.label}</span>
          {status === 'disconnected' && <WifiOff className="h-3 w-3 ml-0.5" />}
          {status === 'reconnecting' && <RefreshCw className="h-3 w-3 animate-spin ml-0.5" />}
          {status === 'connected' && <Wifi className="h-3 w-3 hidden md:inline opacity-75" />}
        </button>
      </TooltipTrigger>
      <TooltipContent>{meta.description}</TooltipContent>
    </Tooltip>
  );
});
