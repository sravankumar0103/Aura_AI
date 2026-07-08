import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

type Shot = { url: string; blob: Blob };

export default function Register() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [camOn, setCamOn] = useState(false);
  const [shots, setShots] = useState<Shot[]>([]);
  const [form, setForm] = useState({
    name: "", employee_id: "", email: "", role: "member", department: "", is_admin: false,
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const startCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      videoRef.current!.srcObject = stream;
      await videoRef.current!.play();
      setCamOn(true);
    } catch {
      setResult({ ok: false, msg: "Could not access the camera." });
    }
  };

  useEffect(() => () => {
    const s = videoRef.current?.srcObject as MediaStream | undefined;
    s?.getTracks().forEach((t) => t.stop());
  }, []);

  const capture = () => {
    const video = videoRef.current!;
    const canvas = canvasRef.current!;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) setShots((s) => [...s, { url: URL.createObjectURL(blob), blob }].slice(0, 5));
    }, "image/jpeg", 0.92);
  };

  const onFiles = (files: FileList | null) => {
    if (!files) return;
    const next: Shot[] = [];
    Array.from(files).slice(0, 5).forEach((f) => next.push({ url: URL.createObjectURL(f), blob: f }));
    setShots((s) => [...s, ...next].slice(0, 5));
  };

  const submit = async () => {
    setResult(null);
    if (!form.name || !form.employee_id) return setResult({ ok: false, msg: "Name and ID are required." });
    if (shots.length === 0) return setResult({ ok: false, msg: "Add at least one face photo." });
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      shots.forEach((s, i) => fd.append("images", s.blob, `face_${i}.jpg`));
      const res = await api.register(fd);
      setResult({ ok: true, msg: res.message });
      setForm({ name: "", employee_id: "", email: "", role: "member", department: "", is_admin: false });
      setShots([]);
    } catch (e: any) {
      setResult({ ok: false, msg: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-up max-w-5xl mx-auto">
      <h1 className="font-display text-2xl md:text-3xl font-700">Register a person</h1>
      <p className="text-[var(--text-dim)] text-sm mt-1 mb-6">
        Capture a few clear, front-facing photos so Aura can recognize them reliably.
      </p>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Camera / capture */}
        <div className="glass-strong p-5">
          <div className="relative rounded-xl overflow-hidden bg-black/40" style={{ aspectRatio: "4 / 3" }}>
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" style={{ transform: "scaleX(-1)" }} playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
            {!camOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <button className="btn btn-primary" onClick={startCam}>Enable camera</button>
                <label className="text-xs text-[var(--text-dim)] cursor-pointer hover:text-white">
                  or upload photos
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
                </label>
              </div>
            )}
          </div>
          {camOn && (
            <div className="flex gap-2 mt-3">
              <button className="btn btn-primary flex-1" onClick={capture} disabled={shots.length >= 5}>
                Capture photo
              </button>
              <label className="btn btn-ghost cursor-pointer">
                Upload
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
              </label>
            </div>
          )}
          {shots.length > 0 && (
            <div className="flex gap-2 mt-3 flex-wrap">
              {shots.map((s, i) => (
                <div key={i} className="relative group">
                  <img src={s.url} className="w-16 h-16 rounded-lg object-cover border border-[var(--border)]" style={{ transform: "scaleX(-1)" }} />
                  <button
                    onClick={() => setShots((arr) => arr.filter((_, j) => j !== i))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--coral)] text-white text-xs opacity-0 group-hover:opacity-100 transition"
                  >×</button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-[var(--text-faint)] mt-3">{shots.length}/5 photos · 3+ recommended</p>
        </div>

        {/* Details form */}
        <div className="glass-strong p-5 space-y-3.5">
          <Field label="Full name *"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Sravan Kumar" /></Field>
          <Field label="ID / Employee ID *"><input className="input" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} placeholder="EMP-1042" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role">
              <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="member">Member</option>
                <option value="employee">Employee</option>
                <option value="student">Student</option>
              </select>
            </Field>
            <Field label="Department"><input className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Engineering" /></Field>
          </div>
          <Field label="Email"><input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@company.com" /></Field>
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-dim)] cursor-pointer pt-1">
            <input type="checkbox" checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} className="accent-[var(--iris)] w-4 h-4" />
            Grant admin access
          </label>

          <button className="btn btn-primary w-full mt-2" onClick={submit} disabled={busy}>
            {busy ? "Enrolling…" : "Enroll person"}
          </button>

          {result && (
            <div className="text-sm px-3.5 py-2.5 rounded-lg animate-fade-up"
              style={{ background: result.ok ? "rgba(94,230,184,0.1)" : "rgba(251,113,133,0.1)", color: result.ok ? "var(--mint)" : "var(--coral)", border: `1px solid ${result.ok ? "rgba(94,230,184,0.3)" : "rgba(251,113,133,0.3)"}` }}>
              {result.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}
