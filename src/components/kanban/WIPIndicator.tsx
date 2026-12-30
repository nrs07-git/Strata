import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface WIPIndicatorProps {
  count: number;
  wipLimit: number | null;
}

export const WIPIndicator = React.memo(function WIPIndicator({
  count,
  wipLimit,
}: WIPIndicatorProps) {
  const isOver = wipLimit !== null && count > wipLimit;
  const isAtLimit = wipLimit !== null && count === wipLimit;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums transition-all',
            isOver &&
              'bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/40 shadow-[0_0_12px_rgba(244,63,94,0.35)] animate-pulse-subtle',
            isAtLimit &&
              'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30',
            !isOver &&
              !isAtLimit &&
              'bg-muted/80 text-muted-foreground border border-transparent'
          )}
        >
          {isOver && <AlertTriangle className="h-3 w-3 text-rose-500 dark:text-rose-400" />}
          <span>{wipLimit !== null ? `${count} / ${wipLimit}` : count}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {wipLimit === null
          ? `${count} card${count === 1 ? '' : 's'} (No WIP limit)`
          : isOver
          ? `WIP limit exceeded (${count} of ${wipLimit} max)`
          : `Work in progress: ${count} of ${wipLimit} max`}
      </TooltipContent>
    </Tooltip>
  );
});
