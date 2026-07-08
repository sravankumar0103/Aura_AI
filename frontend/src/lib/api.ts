const TOKEN_KEY = "aura_admin_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(t: string) {
  localStorage.setItem(TOKEN_KEY, t);
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function req<T>(url: string, opts: RequestInit = {}, admin = false): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers as any) };
  if (admin) {
    const t = getToken();
    if (t) headers["X-Admin-Token"] = t;
  }
  const res = await fetch(url, { ...opts, headers });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail || detail;
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  config: () => req<any>("/api/config"),
  stats: () => req<any>("/api/stats"),
  today: () => req<any[]>("/api/today"),
  activity: () => req<any[]>("/api/activity"),
  users: () => req<any[]>("/api/users"),

  register: (form: FormData) =>
    req<any>("/api/users/register", { method: "POST", body: form }),
  deleteUser: (id: number) =>
    req<any>(`/api/users/${id}`, { method: "DELETE" }),

  adminLogin: (password: string) =>
    req<{ token: string }>("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }),
  adminStats: () => req<any>("/api/admin/stats", {}, true),
  adminAttendance: (day?: string) =>
    req<any[]>(`/api/admin/attendance${day ? `?day=${day}` : ""}`, {}, true),
  adminLeaderboard: () => req<any[]>("/api/admin/leaderboard", {}, true),
  adminFriendGroups: () => req<any[]>("/api/admin/friend-groups", {}, true),
  adminActivity: () => req<any[]>("/api/admin/activity", {}, true),
};
