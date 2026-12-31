import { useState } from 'react';
import { Award } from 'lucide-react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaImage({ src, alt, className = '', fallbackLabel }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-brand-raised text-brand-dim ${className}`}
        role="img"
        aria-label={alt}
      >
        <Award className="h-8 w-8 mb-2 opacity-40" strokeWidth={1.5} />
        {fallbackLabel && <span className="text-xs tracking-wide">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
