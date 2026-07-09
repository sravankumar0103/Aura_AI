// Lightweight, theme-aware charts (no external chart library).

export function BarChart({
  data, height = 170, accent = "var(--iris)", suffix = "",
}: {
  data: { label: string; value: number }[];
  height?: number; accent?: string; suffix?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center justify-end h-full gap-1 group">
          <span className="text-[10px] text-[var(--text-dim)] opacity-0 group-hover:opacity-100 transition">
            {d.value}{suffix}
          </span>
          <div className="w-full rounded-t-md transition-all"
            style={{
              height: `${(d.value / max) * 100}%`,
              minHeight: d.value > 0 ? 3 : 0,
              background: `linear-gradient(180deg, ${accent}, ${accent}55)`,
            }}
            title={`${d.label}: ${d.value}${suffix}`} />
          <span className="text-[9px] text-[var(--text-faint)] whitespace-nowrap">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function LineChart({
  data, height = 170, color = "#8B7BF0", yMin, yMax, zeroLine = false, suffix = "",
}: {
  data: { label: string; value: number }[];
  height?: number; color?: string; yMin?: number; yMax?: number; zeroLine?: boolean; suffix?: string;
}) {
  const W = 320, H = 100, pad = 6;
  const vals = data.map((d) => d.value);
  const lo = yMin ?? Math.min(0, ...vals);
  const hi = yMax ?? Math.max(1, ...vals);
  const span = hi - lo || 1;
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - pad - ((v - lo) / span) * (H - pad * 2);
  const pts = data.map((d, i) => `${x(i)},${y(d.value)}`).join(" ");
  const area = `M ${x(0)},${H - pad} L ${pts.split(" ").join(" L ")} L ${x(data.length - 1)},${H - pad} Z`;
  const zeroY = y(0);
  return (
    <div style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%">
        <defs>
          <linearGradient id={`g-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.35" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {zeroLine && (
          <line x1={pad} y1={zeroY} x2={W - pad} y2={zeroY}
            stroke="var(--border-strong)" strokeWidth="0.5" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
        )}
        <path d={area} fill={`url(#g-${color.replace("#", "")})`} />
        <polyline points={pts} fill="none" stroke={color} strokeWidth="2"
          strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => (
          <circle key={i} cx={x(i)} cy={y(d.value)} r="2" fill={color} vectorEffect="non-scaling-stroke">
            <title>{`${d.label}: ${d.value}${suffix}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-[9px] text-[var(--text-faint)] mt-1">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function Donut({
  data, size = 150,
}: {
  data: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = 42, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" width={size} height={size} className="shrink-0">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="12" />
        {data.map((d, i) => {
          const len = (d.value / total) * c;
          const el = (
            <circle key={i} cx="50" cy="50" r={r} fill="none" stroke={d.color} strokeWidth="12"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
              transform="rotate(-90 50 50)" strokeLinecap="butt">
              <title>{`${d.label}: ${d.value}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
        <text x="50" y="48" textAnchor="middle" className="fill-[var(--text)]" style={{ fontSize: 15, fontWeight: 700 }}>{total}</text>
        <text x="50" y="60" textAnchor="middle" className="fill-[var(--text-faint)]" style={{ fontSize: 6 }}>records</text>
      </svg>
      <div className="space-y-1.5">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: d.color }} />
            <span className="capitalize text-[var(--text-dim)] w-16">{d.label}</span>
            <span className="font-600">{d.value}</span>
            <span className="text-[var(--text-faint)]">{Math.round((d.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
