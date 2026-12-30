import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { Label, WorkspaceMember } from '@/types/database';
import type { BoardFilters } from '@/types/kanban';
import { FilterPanel, getActiveFilterCount } from './FilterMenu';

interface SearchBarProps {
  filters: BoardFilters;
  onFiltersChange: (next: BoardFilters) => void;
  members: WorkspaceMember[];
  labelPresets: Label[];
}

export const SearchBar = React.memo(function SearchBar({
  filters,
  onFiltersChange,
  members,
  labelPresets,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);

  const activeFilterCount = getActiveFilterCount(filters);
  const hasSearchOrFilter = filters.search.trim().length > 0 || activeFilterCount > 0;
  const badgeCount = activeFilterCount + (filters.search.trim() ? 1 : 0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        !(document.activeElement as HTMLElement)?.isContentEditable
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        setDesktopOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      {/* Desktop: Unified Search Input + Instant Filter Dropdown */}
      <div className="hidden md:block w-56 lg:w-72">
        <Popover open={desktopOpen} onOpenChange={setDesktopOpen}>
          <PopoverAnchor asChild>
            <div ref={anchorRef} className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                ref={inputRef}
                value={filters.search}
                onFocus={() => setDesktopOpen(true)}
                onClick={() => setDesktopOpen(true)}
                onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
                placeholder="Search & filter cards..."
                className={cn(
                  'h-8 w-full pl-8 pr-16 text-xs bg-background/50 border-white/10 focus-visible:ring-1',
                  activeFilterCount > 0 && 'border-primary/40'
                )}
              />
              <div className="absolute right-1.5 flex items-center gap-1">
                {filters.search ? (
                  <button
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, search: '' })}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-accent"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none hidden lg:inline-flex h-5 items-center rounded border border-border bg-muted/60 px-1.5 font-mono text-[10px] text-muted-foreground">
                    /
                  </kbd>
                )}
                <button
                  type="button"
                  onClick={() => setDesktopOpen((o) => !o)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors',
                    activeFilterCount > 0 || desktopOpen
                      ? 'bg-primary/20 text-primary'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                  )}
                  aria-label="Toggle search filters"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
                </button>
              </div>
            </div>
          </PopoverAnchor>

          <PopoverContent
            align="end"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              if (anchorRef.current?.contains(e.target as Node)) {
                e.preventDefault();
              }
            }}
            className="w-80 p-4 max-h-[78vh] overflow-y-auto kanban-scroll"
          >
            <FilterPanel
              filters={filters}
              onChange={onFiltersChange}
              members={members}
              labelPresets={labelPresets}
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* Mobile: Compact Search Icon Button -> Opens Search Input + Filters Together */}
      <div className="md:hidden">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="glass"
              size="sm"
              className={cn(
                'relative h-7 w-7 p-0 sm:h-8 sm:w-8 shrink-0',
                hasSearchOrFilter && 'border-primary/50 bg-primary/15 text-primary'
              )}
              aria-label="Search and filter cards"
            >
              <Search className="h-3.5 w-3.5" />
              {badgeCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {badgeCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[calc(100vw-1.5rem)] max-w-sm p-4 space-y-4 max-h-[82vh] overflow-y-auto kanban-scroll"
          >
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={filters.search}
                onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
                placeholder="Search title, description, labels..."
                autoFocus
                className="h-9 w-full pl-8 pr-8 text-xs bg-background/60"
              />
              {filters.search && (
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, search: '' })}
                  className="absolute right-2 rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-accent"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Separator />

            <FilterPanel
              filters={filters}
              onChange={onFiltersChange}
              members={members}
              labelPresets={labelPresets}
            />
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
});
