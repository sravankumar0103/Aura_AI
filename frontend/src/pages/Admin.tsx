import { useEffect, useState } from "react";
import { StatCard } from "../components/StatCard";
import { emotionMeta, statusMeta } from "../lib/emotion";
import { getSettings } from "../lib/settings";
import { store } from "../data";
import {
  attendanceForDay,
  dashboardStats,
  knownFriendGroups,
  leaderboard,
  recentActivity,
} from "../data/service";

const AUTH_KEY = "aura_admin_ok";

export default function Admin() {
  const [authed, setAuthed] = useState(localStorage.getItem(AUTH_KEY) === "1");
  return authed ? (
    <AdminPanel onLogout={() => { localStorage.removeItem(AUTH_KEY); setAuthed(false); }} />
  ) : (
    <Login onOk={() => { localStorage.setItem(AUTH_KEY, "1"); setAuthed(true); }} />
  );
}

function Login({ onOk }: { onOk: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pw === getSettings().adminPassword) onOk();
    else setErr("Incorrect admin password.");
  };
  return (
    <div className="animate-fade-up max-w-sm mx-auto mt-16">
      <div className="glass-strong p-7 text-center">
        <div className="text-3xl mb-2">🔐</div>
        <h1 className="font-display text-xl font-700">Admin access</h1>
        <p className="text-sm text-[var(--text-dim)] mt-1 mb-5">Enter the admin password to view analytics.</p>
        <form onSubmit={submit} className="space-y-3">
          <input className="input text-center" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
          <button className="btn btn-primary w-full">Unlock</button>
          {err && <div className="text-sm text-[var(--coral)]">{err}</div>}
        </form>
        <p className="text-xs text-[var(--text-faint)] mt-4">Default: <code className="text-[var(--text-dim)]">aura-admin</code> (change it in Settings)</p>
      </div>
    </div>
  );
}

const TABS = ["Attendance", "Participation", "Friend groups", "Activity"] as const;

function AdminPanel({ onLogout }: { onLogout: () => void }) {
  const [stats, setStats] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [board, setBoard] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Attendance");

  const load = () => {
    dashboardStats().then(setStats);
    attendanceForDay().then(setRows);
    leaderboard().then(setBoard);
    knownFriendGroups().then(setGroups);
    recentActivity(50).then(setActivity);
  };
  useEffect(() => { load(); const iv = setInterval(load, 5000); return () => clearInterval(iv); }, []);

  const maxHours = Math.max(1, ...board.map((b) => b.total_hours));

  return (
    <div className="animate-fade-up space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-700">Admin console</h1>
          <p className="text-[var(--text-dim)] text-sm mt-1">Live workforce & wellbeing analytics.</p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn btn-ghost"
            onClick={async () => {
              if (confirm("Reset all attendance & greetings for today and prior days? People stay registered.")) {
                await store.clearAttendance();
                load();
              }
            }}
          >
            Reset attendance
          </button>
          <button className="btn btn-ghost" onClick={onLogout}>Sign out</button>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <StatCard label="Total" value={stats?.total_users ?? "—"} accent="#8B7BF0" />
        <StatCard label="Present" value={stats?.present_today ?? "—"} accent="#5EB8F0" />
        <StatCard label="Active" value={stats?.active_now ?? "—"} accent="#5EE6B8" />
        <StatCard label="Overtime" value={stats?.overtime_today ?? "—"} accent="#F5B968" />
        <StatCard label="Full day" value={stats?.full_time_today ?? "—"} accent="#A3E635" />
        <StatCard label="Left early" value={stats?.early_leave_today ?? "—"} accent="#FB7185" />
      </section>

      <div className="flex gap-1 p-1 glass rounded-xl w-fit text-sm font-600">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg transition-all ${tab === t ? "text-[#14101f]" : "text-[var(--text-dim)] hover:text-white"}`}
            style={tab === t ? { background: "var(--aura)" } : {}}>
            {t}
          </button>
        ))}
      </div>

      <section className="glass-strong p-5">
        {tab === "Attendance" && <AttendanceTable rows={rows} />}
        {tab === "Participation" && <Leaderboard board={board} max={maxHours} />}
        {tab === "Friend groups" && <FriendGroups groups={groups} />}
        {tab === "Activity" && <Activity activity={activity} />}
      </section>
    </div>
  );
}

function AttendanceTable({ rows }: { rows: any[] }) {
  if (!rows.length) return <Empty text="No attendance records for today yet." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-[var(--text-faint)] border-b border-[var(--border)]">
            <th className="py-2.5 pr-4">Name</th><th className="pr-4">Dept</th><th className="pr-4">In</th>
            <th className="pr-4">Out</th><th className="pr-4">Mood</th><th className="pr-4">Hours</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const st = statusMeta(r.status);
            return (
              <tr key={r.user_id} className="border-b border-[var(--border)]/50 hover:bg-white/[0.02]">
                <td className="py-3 pr-4 font-600">{r.name}<div className="text-xs text-[var(--text-faint)] font-400">{r.employee_id}</div></td>
                <td className="pr-4 text-[var(--text-dim)]">{r.department || "—"}</td>
                <td className="pr-4 text-[var(--text-dim)]">{fmt(r.check_in)}</td>
                <td className="pr-4 text-[var(--text-dim)]">{fmt(r.check_out)}</td>
                <td className="pr-4"><span className="chip" style={{ borderColor: emotionMeta(r.check_in_emotion).color + "66" }}>{emotionMeta(r.check_in_emotion).emoji} {r.check_in_emotion}</span></td>
                <td className="pr-4 font-600">{r.hours}h</td>
                <td><span className="text-xs font-600 px-2.5 py-1 rounded-md" style={{ color: st.color, background: st.color + "1a" }}>{st.label}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Leaderboard({ board, max }: { board: any[]; max: number }) {
  if (!board.length) return <Empty text="No participation data yet." />;
  return (
    <div className="space-y-3">
      {board.map((b, i) => (
        <div key={b.user_id} className="flex items-center gap-3">
          <span className="w-5 text-xs text-[var(--text-faint)]">{i + 1}</span>
          <div className="w-40 truncate font-600 text-sm">{b.name}<div className="text-xs text-[var(--text-faint)] font-400">{b.days_present} days</div></div>
          <div className="flex-1 h-7 rounded-lg bg-white/[0.03] overflow-hidden">
            <div className="h-full rounded-lg flex items-center justify-end pr-2 text-xs font-700 text-[#14101f]"
              style={{ width: `${Math.max(8, (b.total_hours / max) * 100)}%`, background: "var(--aura)" }}>
              {b.total_hours}h
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function FriendGroups({ groups }: { groups: any[] }) {
  if (!groups.length) return <Empty text="No friend groups detected yet. They form when the same people arrive together on several days." />;
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {groups.map((g, i) => (
        <div key={i} className="p-4 rounded-xl bg-white/[0.02] border border-[var(--border)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs uppercase tracking-wider text-[var(--text-faint)]">Group of {g.size}</span>
            <span className="chip" style={{ borderColor: "rgba(139,123,240,0.4)" }}>🤝 {g.daysTogether} days together</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {g.members.map((m: string) => (
              <span key={m} className="px-2.5 py-1 rounded-lg text-sm font-600 bg-white/[0.04] border border-[var(--border)]">{m}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Activity({ activity }: { activity: any[] }) {
  if (!activity.length) return <Empty text="No greetings logged yet." />;
  return (
    <div className="space-y-3 max-h-[32rem] overflow-y-auto pr-1">
      {activity.map((a, i) => (
        <div key={i} className="flex gap-3 p-3 rounded-xl bg-white/[0.02] border border-[var(--border)]">
          <div className="text-xs text-[var(--text-faint)] w-16 shrink-0">{fmt(a.at)}</div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="font-600 text-sm">{a.name}</span>
              <span className="chip">{a.kind.replace("_", " ")}</span>
              {a.emotion && <span className="chip">{emotionMeta(a.emotion).emoji} {a.emotion}</span>}
            </div>
            <p className="text-sm text-[var(--text-dim)]">"{a.text}"</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function fmt(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function Empty({ text }: { text: string }) {
  return <div className="text-sm text-[var(--text-faint)] py-10 text-center max-w-md mx-auto">{text}</div>;
}
