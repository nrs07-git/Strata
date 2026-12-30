import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn, getAvatarGradient, getInitials } from '@/lib/utils';
import type { Profile } from '@/types/database';

interface UserAvatarProps {
  profile?: Profile | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export const UserAvatar = React.memo(function UserAvatar({
  profile,
  name,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const displayName = profile?.username || name || profile?.email || 'User';
  const gradient = getAvatarGradient(profile?.id || displayName);

  return (
    <Avatar className={cn(SIZE_CLASSES[size], 'ring-1 ring-white/15', className)}>
      {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={displayName} />}
      <AvatarFallback className={cn('bg-gradient-to-br text-white font-semibold', gradient)}>
        {getInitials(displayName)}
      </AvatarFallback>
    </Avatar>
  );
});
