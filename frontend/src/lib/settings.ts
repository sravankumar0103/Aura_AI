// App settings — defaults with localStorage overrides (edited from the Settings page).

export interface Settings {
  orgName: string;
  workdayHours: number;
  overtimeThresholdHours: number;
  friendGroupMinDays: number;
  eventCooldownSeconds: number; // debounce between attendance events per person
  greetCooldownSeconds: number; // debounce between spoken greetings per person
  requireLiveness: boolean; // block photo/screen spoofing
  matchThreshold: number; // 0..1 face-match strictness
  adminPassword: string; // local admin gate (until Supabase auth)
}

const DEFAULTS: Settings = {
  orgName: "Aura",
  workdayHours: 8,
  overtimeThresholdHours: 8.5,
  friendGroupMinDays: 3,
  eventCooldownSeconds: 60,
  greetCooldownSeconds: 30,
  requireLiveness: false,
  matchThreshold: 0.5,
  adminPassword: "aura-admin",
};

const KEY = "aura_settings";

export function getSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Partial<Settings>) {
  const merged = { ...getSettings(), ...s };
  localStorage.setItem(KEY, JSON.stringify(merged));
  return merged;
}

export { DEFAULTS as DEFAULT_SETTINGS };
