import { useState } from "react";
import { getSettings, saveSettings, type Settings as S } from "../../lib/settings";

export default function Settings() {
  const [s, setS] = useState<S>(getSettings());
  const [saved, setSaved] = useState(false);

  const set = (patch: Partial<S>) => { setS({ ...s, ...patch }); setSaved(false); };
  const save = () => { saveSettings(s); setSaved(true); setTimeout(() => setSaved(false), 2500); };

  return (
    <div className="max-w-2xl space-y-6">
      <Group title="Organization">
        <Row label="Organization name" hint="Shown across the app">
          <input className="input" value={s.orgName} onChange={(e) => set({ orgName: e.target.value })} />
        </Row>
      </Group>

      <Group title="Workday rules">
        <Row label="Full day (hours)" hint="A complete day of work">
          <input type="number" step="0.5" className="input w-28" value={s.workdayHours} onChange={(e) => set({ workdayHours: +e.target.value })} />
        </Row>
        <Row label="Overtime after (hours)" hint="Above this earns appreciation">
          <input type="number" step="0.5" className="input w-28" value={s.overtimeThresholdHours} onChange={(e) => set({ overtimeThresholdHours: +e.target.value })} />
        </Row>
        <Row label="Friend group after (days)" hint="Same people arriving together">
          <input type="number" className="input w-28" value={s.friendGroupMinDays} onChange={(e) => set({ friendGroupMinDays: +e.target.value })} />
        </Row>
      </Group>

      <Group title="Recognition & security">
        <Row label="Anti-spoofing (liveness)" hint="Block photos/screens from checking in">
          <Toggle on={s.requireLiveness} onChange={(v) => set({ requireLiveness: v })} />
        </Row>
        <Row label={`Match strictness · ${s.matchThreshold.toFixed(2)}`} hint="Higher = stricter face match">
          <input type="range" min={0.3} max={0.8} step={0.01} value={s.matchThreshold}
            onChange={(e) => set({ matchThreshold: +e.target.value })} className="w-48 accent-[var(--iris)]" />
        </Row>
        <Row label="Greeting cooldown (seconds)" hint="Min gap before re-greeting a person">
          <input type="number" className="input w-28" value={s.greetCooldownSeconds} onChange={(e) => set({ greetCooldownSeconds: +e.target.value })} />
        </Row>
      </Group>

      <Group title="Admin access">
        <Row label="Admin password" hint="Used to unlock this console">
          <input className="input" value={s.adminPassword} onChange={(e) => set({ adminPassword: e.target.value })} />
        </Row>
      </Group>

      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={save}>Save settings</button>
        {saved && <span className="text-sm text-[var(--mint)] animate-fade-up">✓ Saved — applies immediately</span>}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-5 rounded-xl bg-white/[0.02] border border-[var(--border)]">
      <h3 className="font-600 mb-3">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="text-sm font-500">{label}</div>
        {hint && <div className="text-xs text-[var(--text-faint)]">{hint}</div>}
      </div>
      {children}
    </div>
  );
}
function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)}
      className="relative w-11 h-6 rounded-full transition-colors shrink-0"
      style={{ background: on ? "var(--iris)" : "rgba(255,255,255,0.12)" }}>
      <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform"
        style={{ transform: on ? "translateX(20px)" : "none" }} />
    </button>
  );
}
