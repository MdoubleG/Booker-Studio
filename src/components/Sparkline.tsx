interface SparklineProps {
  values: number[];
  labels?: string[];
  color?: string;
  height?: number;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: number;
}

export function Sparkline({
  values,
  labels,
  color = 'var(--brand-accent-text)',
  height = 84,
  min,
  max,
  unit = '',
  decimals = 2,
}: SparklineProps) {
  if (values.length === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-brand-dim" style={{ height }}>
        No data yet
      </div>
    );
  }

  const width = 360;
  const padX = 10;
  const padY = 14;
  const vMin = min ?? Math.min(...values) * 0.92;
  const vMax = max ?? Math.max(...values) * 1.06;
  const range = Math.max(0.01, vMax - vMin);

  const pts = values.map((v, i) => {
    const x = values.length === 1 ? width / 2 : padX + (i / (values.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (v - vMin) / range) * (height - padY * 2);
    return { x, y, v };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height - 2} L ${pts[0].x.toFixed(1)} ${height - 2} Z`;
  const last = pts[pts.length - 1];
  const gradId = `spark-${color.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" style={{ height }} role="img" aria-label="Trend chart">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.26" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={padX} y1={height - 2} x2={width - padX} y2={height - 2} stroke="var(--brand-line)" strokeWidth="1" />
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={i === pts.length - 1 ? 3.5 : 2}
            fill={i === pts.length - 1 ? color : 'var(--brand-surface)'}
            stroke={color}
            strokeWidth="1.5"
          />
        ))}
        <text
          x={Math.min(width - 6, last.x + 8)}
          y={Math.max(12, last.y - 7)}
          textAnchor={last.x > width - 60 ? 'end' : 'start'}
          fill="var(--brand-ink)"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
        >
          {last.v.toFixed(decimals)}
          {unit}
        </text>
      </svg>
      {labels && labels.length > 0 && (
        <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num text-brand-dim px-1">
          <span>{labels[0]}</span>
          <span>{labels[labels.length - 1]}</span>
        </div>
      )}
    </div>
  );
}
