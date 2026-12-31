import { useEffect, useState } from 'react';
import { getWrestlerPortrait } from '../game/catalog';
import { Wrestler } from '../game/types';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

interface WrestlerAvatarProps {
  wrestler: Pick<Wrestler, 'id' | 'name' | 'monogram' | 'alignment' | 'portraitUrl'>;
  size?: AvatarSize;
  className?: string;
}

export function WrestlerAvatar({ wrestler, size = 'sm', className = '' }: WrestlerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = getWrestlerPortrait(wrestler);
  useEffect(() => {
    setImgFailed(false);
  }, [src]);
  const borderClass =
    wrestler.alignment === 'face'
      ? 'border-[#22A06B]/60'
      : 'border-[#C84654]/60';
  const fallbackBg =
    wrestler.alignment === 'face'
      ? 'bg-[#12201C] text-[#45C790]'
      : 'bg-[#221519] text-[#E06C78]';

  if (src && !imgFailed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-md overflow-hidden border ${borderClass} bg-brand-surface shrink-0 ${className}`}
      >
        <img
          src={src}
          alt={wrestler.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={wrestler.name}
      className={`${SIZE_CLASSES[size]} rounded-md border ${borderClass} ${fallbackBg} font-display font-bold tracking-wide flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {wrestler.monogram}
    </div>
  );
}
