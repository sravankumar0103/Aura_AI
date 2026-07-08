export function AuraMark({ size = 34, spin = false }: { size?: number; spin?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={spin ? "animate-aura-spin" : ""}
    >
      <defs>
        <linearGradient id="auraStroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8B7BF0" />
          <stop offset="0.5" stopColor="#D47BF0" />
          <stop offset="1" stopColor="#F5B968" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="40" fill="none" stroke="url(#auraStroke)" strokeWidth="9" />
      <circle cx="50" cy="50" r="24" fill="none" stroke="url(#auraStroke)" strokeWidth="5" opacity="0.55" />
      <circle cx="50" cy="50" r="7" fill="url(#auraStroke)" />
    </svg>
  );
}

export function AuraWordmark() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <AuraMark size={30} />
      <div className="leading-none">
        <div className="font-display text-lg font-700 tracking-tight">Aura</div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-[var(--text-faint)]">
          Attendance
        </div>
      </div>
    </div>
  );
}
