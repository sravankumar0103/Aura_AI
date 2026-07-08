export function StatCard({
  label, value, sub, accent = "#8B7BF0", icon,
}: {
  label: string; value: string | number; sub?: string; accent?: string; icon?: string;
}) {
  return (
    <div className="glass-strong p-5 relative overflow-hidden">
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-20 blur-2xl" style={{ background: accent }} />
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.14em] text-[var(--text-dim)]">{label}</span>
        {icon && <span className="text-lg">{icon}</span>}
      </div>
      <div className="font-display text-3xl font-700 mt-2" style={{ color: accent }}>{value}</div>
      {sub && <div className="text-xs text-[var(--text-faint)] mt-1">{sub}</div>}
    </div>
  );
}

export function EmotionChip({ emotion }: { emotion?: string }) {
  return <span className="chip">{emotion ?? "—"}</span>;
}
