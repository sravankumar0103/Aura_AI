import { useEffect, useState } from "react";
import { attendanceInRange, type HistoryRow } from "../../data/service";
import { dayStr } from "../../lib/rules";
import { statusMeta, emotionMeta } from "../../lib/emotion";
import { downloadCSV } from "../../lib/csv";

export default function History() {
  const today = dayStr();
  const weekAgo = dayStr(new Date(Date.now() - 6 * 86400000));
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [rows, setRows] = useState<HistoryRow[]>([]);

  const load = () => attendanceInRange(from, to).then(setRows);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [from, to]);

  const exportCsv = () => {
    downloadCSV(
      `aura-attendance_${from}_to_${to}`,
      rows.map((r) => ({
        Date: r.day, Name: r.name, ID: r.employee_id, Department: r.department,
        "Check in": fmtTime(r.check_in), "Check out": r.check_out ? fmtTime(r.check_out) : "",
        Hours: r.hours, Status: r.status,
        "Mood in": r.check_in_emotion ?? "", "Mood out": r.check_out_emotion ?? "",
      }))
    );
  };

  const totalHours = rows.reduce((s, r) => s + r.hours, 0);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <div><span className="label">From</span><input type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><span className="label">To</span><input type="date" className="input" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} /></div>
        <div className="flex-1" />
        <button className="btn btn-ghost" onClick={exportCsv} disabled={!rows.length}>⬇ Export CSV</button>
      </div>

      <div className="flex gap-4 text-sm text-[var(--text-dim)] mb-3">
        <span><b className="text-[var(--text)]">{rows.length}</b> records</span>
        <span><b className="text-[var(--text)]">{totalHours.toFixed(1)}</b> total hours</span>
      </div>

      {rows.length === 0 ? (
        <div className="text-sm text-[var(--text-faint)] py-10 text-center">No attendance in this range.</div>
      ) : (
        <div className="overflow-x-auto max-h-[30rem] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[var(--surface-solid)]">
              <tr className="text-left text-xs uppercase tracking-wider text-[var(--text-faint)] border-b border-[var(--border)]">
                <th className="py-2.5 pr-4">Date</th><th className="pr-4">Name</th><th className="pr-4">In</th>
                <th className="pr-4">Out</th><th className="pr-4">Mood</th><th className="pr-4">Hours</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const st = statusMeta(r.status);
                return (
                  <tr key={i} className="border-b border-[var(--border)]/50 hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-4 text-[var(--text-dim)]">{r.day}</td>
                    <td className="pr-4 font-600">{r.name}<div className="text-xs text-[var(--text-faint)] font-400">{r.employee_id}</div></td>
                    <td className="pr-4 text-[var(--text-dim)]">{fmtTime(r.check_in)}</td>
                    <td className="pr-4 text-[var(--text-dim)]">{r.check_out ? fmtTime(r.check_out) : "—"}</td>
                    <td className="pr-4"><span className="chip">{emotionMeta(r.check_in_emotion ?? undefined).emoji} {r.check_in_emotion ?? "—"}</span></td>
                    <td className="pr-4 font-600">{r.hours}h</td>
                    <td><span className="text-xs font-600 px-2.5 py-1 rounded-md" style={{ color: st.color, background: st.color + "1a" }}>{st.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
