import { getBrandTheme } from '../game/brandThemes';
import { PromotionId } from '../game/types';

interface BrandMarkProps {
  size?: 'sm' | 'lg';
  promotionId?: PromotionId;
}

export function PromotionEmblem({
  promotionId,
  className = 'h-7 w-auto',
}: {
  promotionId: PromotionId;
  className?: string;
}) {
  if (promotionId === 'wwe_raw') {
    return (
      <svg
        viewBox="0 0 112 36"
        fill="none"
        aria-label="WWE Monday Night RAW"
        className={className}
      >
        <path d="M4 33L13 3H108L99 33H4Z" fill="#D11932" />
        <path d="M13 3H108L106 7H11.8L13 3Z" fill="#FF6B7E" opacity="0.7" />
        <path d="M4 33L5.4 28.5H100.4L99 33H4Z" fill="#700B18" />
        <path d="M96 3H102L91 33H85L96 3Z" fill="#FFFFFF" opacity="0.16" />
        <text
          x="52"
          y="25.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="24"
          letterSpacing="2.5"
        >
          RAW
        </text>
      </svg>
    );
  }

  if (promotionId === 'wwe_sd') {
    return (
      <svg
        viewBox="0 0 144 36"
        fill="none"
        aria-label="WWE Friday Night SmackDown"
        className={className}
      >
        <path d="M2 18L11 4H134L142 18L134 32H11L2 18Z" fill="#0F2654" stroke="#3B82F6" strokeWidth="1.5" />
        <path d="M11 4H134L138 11H7L11 4Z" fill="#1E55D3" opacity="0.6" />
        <path d="M16 10L24 18L16 26H11L19 18L11 10H16Z" fill="#60A5FA" />
        <path d="M128 10L120 18L128 26H133L125 18L133 10H128Z" fill="#60A5FA" />
        <text
          x="72"
          y="24"
          textAnchor="middle"
          fill="#F8FAFC"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="19"
          letterSpacing="1.6"
        >
          SMACKDOWN
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 36"
      fill="none"
      aria-label="All Elite Wrestling"
      className={className}
    >
      <path d="M8 4H112L116 10V26L112 32H8L4 26V10L8 4Z" fill="#131317" stroke="#D4A43E" strokeWidth="1.6" />
      <path d="M14 4L20 10M106 4L100 10M14 32L20 26M106 32L100 26" stroke="#D4A43E" strokeWidth="1.2" opacity="0.7" />
      <path d="M17 18L22 11L27 18L22 25L17 18Z" fill="#D4A43E" />
      <path d="M93 18L98 11L103 18L98 25L93 18Z" fill="#D4A43E" />
      <text
        x="60"
        y="24.5"
        textAnchor="middle"
        fill="#F5D076"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize="21"
        letterSpacing="3.5"
      >
        AEW
      </text>
    </svg>
  );
}

export function BrandMark({ size = 'sm', promotionId = 'wwe_raw' }: BrandMarkProps) {
  const theme = getBrandTheme(promotionId);

  if (size === 'lg') {
    return (
      <div className="flex flex-wrap items-center gap-4 select-none">
        <div className="flex items-center gap-3">
          <PromotionEmblem promotionId={promotionId} className="h-10 sm:h-12 w-auto shrink-0" />
          <div className="h-8 w-px bg-brand-line hidden sm:block" aria-hidden="true" />
        </div>
        <div>
          <div className="font-display text-4xl sm:text-5xl font-bold leading-none tracking-[0.06em] text-brand-ink">
            BOOKER
          </div>
          <div className="mt-1 text-[11px] font-semibold tracking-[0.18em] uppercase text-brand-accent-text">
            {theme.networkTag}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <PromotionEmblem promotionId={promotionId} className="h-6 w-auto shrink-0" />
      <span className="text-[10px] font-mono-num uppercase tracking-[0.16em] text-brand-muted hidden xl:inline">
        GM
      </span>
    </div>
  );
}
