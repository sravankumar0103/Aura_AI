import { useEffect, useMemo, useState } from "react";
import { listPeople, removeUser, updateUser, type PersonRow } from "../../data/service";
import type { User } from "../../data/types";

export default function People() {
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<PersonRow | null>(null);

  const load = () => listPeople().then(setPeople);
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return people;
    return people.filter((p) =>
      [p.name, p.employeeId, p.department, p.role].some((v) => (v ?? "").toLowerCase().includes(s))
    );
  }, [people, q]);

  const del = async (p: PersonRow) => {
    if (confirm(`Delete ${p.name}? This removes their face data and attendance.`)) {
      await removeUser(p.id);
      load();
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <input className="input max-w-xs" placeholder="Search name, ID, department…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-sm text-[var(--text-dim)]">{filtered.length} of {people.length}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="text-sm text-[var(--text-faint)] py-10 text-center">No people found. Enroll someone on the Register page.</div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((p) => (
            <div key={p.id} className="p-4 rounded-xl bg-white/[0.02] border border-[var(--border)] flex gap-3">
              {p.thumb ? (
                <img src={p.thumb} className="w-14 h-14 rounded-lg object-cover border border-[var(--border)]" />
              ) : (
                <div className="w-14 h-14 rounded-lg grid place-items-center text-xl font-700 bg-white/[0.04]">{p.name[0]}</div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-600 truncate">{p.name}</span>
                  {p.isAdmin && <span className="chip" style={{ borderColor: "rgba(139,123,240,0.4)" }}>admin</span>}
                </div>
                <div className="text-xs text-[var(--text-faint)]">{p.employeeId} · {p.department || p.role}</div>
                <div className="text-xs text-[var(--text-faint)] mt-0.5">{p.faceCount} face{p.faceCount !== 1 ? "s" : ""}</div>
                <div className="flex gap-2 mt-2">
                  <button className="text-xs px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] transition" onClick={() => setEditing(p)}>Edit</button>
                  <button className="text-xs px-2 py-1 rounded-md text-[var(--coral)] hover:bg-[var(--coral)]/10 transition" onClick={() => del(p)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <EditModal person={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </div>
  );
}

function EditModal({ person, onClose, onSaved }: { person: PersonRow; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: person.name, employeeId: person.employeeId, email: person.email ?? "",
    role: person.role, department: person.department ?? "", isAdmin: person.isAdmin,
  });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const updated: User = {
      id: person.id, createdAt: person.createdAt,
      name: form.name.trim(), employeeId: form.employeeId.trim(), email: form.email || undefined,
      role: form.role, department: form.department || undefined, isAdmin: form.isAdmin,
    };
    await updateUser(updated);
    setBusy(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="glass-strong p-6 w-full max-w-md animate-fade-up" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-lg font-700 mb-4">Edit {person.name}</h3>
        <div className="space-y-3">
          <div><span className="label">Full name</span><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><span className="label">ID</span><input className="input" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} /></div>
            <div><span className="label">Department</span><input className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
          </div>
          <div><span className="label">Role</span>
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="member">Member</option><option value="employee">Employee</option><option value="student">Student</option>
            </select>
          </div>
          <div><span className="label">Email</span><input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-dim)] cursor-pointer">
            <input type="checkbox" checked={form.isAdmin} onChange={(e) => setForm({ ...form, isAdmin: e.target.checked })} className="accent-[var(--iris)] w-4 h-4" />
            Admin access
          </label>
        </div>
        <div className="flex gap-2 mt-5">
          <button className="btn btn-primary flex-1" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
