// High-level operations built on the DataStore: registration, the attendance
// state machine, group/friend detection, greeting logs, and analytics.
import { greetCheckIn, greetCheckOut, greetGroup, greetGroupCheckout, greetWelcomeBack } from "../lib/greetings";
import { classifyStatus, dayStr, hoursBetween } from "../lib/rules";
import { getSettings } from "../lib/settings";
import { store, uid } from "./index";
import type { Attendance, AttendanceStatus, FaceRecord, GreetingLog, User } from "./types";

// ------------------------------------------------------------------ //
// Registration
// ------------------------------------------------------------------ //
export interface NewUser {
  employeeId: string;
  name: string;
  email?: string;
  role: string;
  department?: string;
  isAdmin: boolean;
}
export interface EnrollFace {
  embedding: number[];
  imageDataUrl?: string;
}

export async function registerUser(details: NewUser, faces: EnrollFace[]): Promise<User> {
  const existing = await store.getUserByEmployeeId(details.employeeId.trim());
  if (existing) throw new Error(`ID '${details.employeeId}' is already registered.`);
  if (!faces.length) throw new Error("At least one face is required.");

  const user: User = {
    id: uid(),
    employeeId: details.employeeId.trim(),
    name: details.name.trim(),
    email: details.email,
    role: details.role,
    department: details.department,
    isAdmin: details.isAdmin,
    createdAt: new Date().toISOString(),
  };
  await store.addUser(user);
  for (const f of faces) {
    const rec: FaceRecord = {
      id: uid(),
      userId: user.id,
      embedding: f.embedding,
      imageDataUrl: f.imageDataUrl,
      createdAt: new Date().toISOString(),
    };
    await store.addFace(rec);
  }
  return user;
}

export async function getEnrolled(): Promise<{ userId: string; embedding: number[] }[]> {
  const faces = await store.listFaces();
  return faces.map((f) => ({ userId: f.userId, embedding: f.embedding }));
}

// ------------------------------------------------------------------ //
// Attendance state machine
// ------------------------------------------------------------------ //
export type EventType = "check_in" | "check_out" | "noop" | "already_done" | "not_checked_in";
export interface AttendanceEvent {
  type: EventType;
  attendance?: Attendance;
  workedHours: number;
  status: AttendanceStatus;
}

export async function recordEvent(
  userId: string,
  emotion: string | undefined,
  mode: "in" | "out"
): Promise<AttendanceEvent> {
  const now = new Date();
  const today = dayStr(now);
  const rec = await store.getAttendance(userId, today);

  if (mode === "in") {
    if (!rec) {
      const a: Attendance = {
        id: uid(),
        userId,
        day: today,
        checkIn: now.toISOString(),
        checkInEmotion: emotion,
        workedSeconds: 0,
        status: "present",
      };
      await store.putAttendance(a);
      return { type: "check_in", attendance: a, workedHours: 0, status: "present" };
    }
    return {
      type: rec.checkOut ? "already_done" : "noop",
      attendance: rec,
      workedHours: (rec.workedSeconds || 0) / 3600,
      status: rec.status,
    };
  }

  // mode === "out"
  if (!rec) return { type: "not_checked_in", workedHours: 0, status: "present" };
  if (!rec.checkOut) {
    const worked = hoursBetween(rec.checkIn, now.toISOString());
    const updated: Attendance = {
      ...rec,
      checkOut: now.toISOString(),
      checkOutEmotion: emotion,
      workedSeconds: Math.round(worked * 3600),
      status: classifyStatus(worked),
    };
    await store.putAttendance(updated);
    return { type: "check_out", attendance: updated, workedHours: worked, status: updated.status };
  }
  return {
    type: "already_done",
    attendance: rec,
    workedHours: rec.workedSeconds / 3600,
    status: rec.status,
  };
}

// ------------------------------------------------------------------ //
// Greetings
// ------------------------------------------------------------------ //
export { greetCheckIn, greetCheckOut, greetGroup, greetGroupCheckout, greetWelcomeBack };

export async function logGreeting(
  kind: GreetingLog["kind"],
  text: string,
  userId?: string,
  emotion?: string
) {
  await store.addGreeting({ id: uid(), kind, text, userId, emotion, at: new Date().toISOString() });
}

// ------------------------------------------------------------------ //
// Groups / friends
// ------------------------------------------------------------------ //
export function signature(userIds: string[]): string {
  return [...new Set(userIds)].sort().join(",");
}

export async function recordSighting(userIds: string[]): Promise<void> {
  const ids = [...new Set(userIds)];
  if (ids.length < 2) return;
  const day = dayStr();
  const sig = signature(ids);
  const all = await store.listSightings();
  if (all.some((s) => s.signature === sig && s.day === day)) return;
  await store.addSighting({ id: uid(), signature: sig, day, size: ids.length });
}

export async function isFriendGroup(userIds: string[]): Promise<boolean> {
  const ids = [...new Set(userIds)];
  if (ids.length < 2) return false;
  const sig = signature(ids);
  const all = await store.listSightings();
  const days = new Set(all.filter((s) => s.signature === sig).map((s) => s.day));
  return days.size >= getSettings().friendGroupMinDays;
}

export async function knownFriendGroups() {
  const [sightings, users] = await Promise.all([store.listSightings(), store.listUsers()]);
  const nameOf = new Map(users.map((u) => [u.id, u.name] as const));
  const bySig = new Map<string, Set<string>>();
  for (const s of sightings) {
    if (!bySig.has(s.signature)) bySig.set(s.signature, new Set());
    bySig.get(s.signature)!.add(s.day);
  }
  const min = getSettings().friendGroupMinDays;
  const out: { members: string[]; size: number; daysTogether: number }[] = [];
  for (const [sig, days] of bySig) {
    if (days.size < min) continue;
    const ids = sig.split(",");
    out.push({
      members: ids.map((i) => nameOf.get(i) ?? "#" + i),
      size: ids.length,
      daysTogether: days.size,
    });
  }
  out.sort((a, b) => b.daysTogether - a.daysTogether);
  return out;
}

// ------------------------------------------------------------------ //
// Analytics
// ------------------------------------------------------------------ //
export async function dashboardStats(day = dayStr()) {
  const [rows, users] = await Promise.all([store.listAttendanceByDay(day), store.listUsers()]);
  const completed = rows.filter((r) => r.checkOut);
  const avg = completed.length
    ? completed.reduce((s, r) => s + r.workedSeconds, 0) / 3600 / completed.length
    : 0;
  return {
    total_users: users.length,
    present_today: rows.length,
    active_now: rows.filter((r) => !r.checkOut).length,
    overtime_today: rows.filter((r) => r.status === "overtime").length,
    full_time_today: rows.filter((r) => r.status === "full_time").length,
    early_leave_today: rows.filter((r) => r.status === "early_leave").length,
    avg_hours_today: Math.round(avg * 100) / 100,
  };
}

function liveHours(r: Attendance): number {
  const end = r.checkOut ?? new Date().toISOString();
  return Math.round(hoursBetween(r.checkIn, end) * 100) / 100;
}

export async function attendanceForDay(day = dayStr()) {
  const [rows, users] = await Promise.all([store.listAttendanceByDay(day), store.listUsers()]);
  const byId = new Map(users.map((u) => [u.id, u] as const));
  return rows
    .map((r) => {
      const u = byId.get(r.userId);
      return {
        user_id: r.userId,
        name: u?.name ?? "Unknown",
        employee_id: u?.employeeId ?? "",
        department: u?.department ?? "",
        role: u?.role ?? "",
        check_in: r.checkIn,
        check_out: r.checkOut ?? null,
        check_in_emotion: r.checkInEmotion ?? null,
        check_out_emotion: r.checkOutEmotion ?? null,
        hours: liveHours(r),
        status: r.checkOut ? r.status : "active",
      };
    })
    .sort((a, b) => (a.check_in < b.check_in ? 1 : -1));
}

export async function recentActivity(limit = 30) {
  const [greetings, users] = await Promise.all([store.listGreetings(limit), store.listUsers()]);
  const nameOf = new Map(users.map((u) => [u.id, u.name] as const));
  return greetings.map((g) => ({
    name: g.userId ? nameOf.get(g.userId) ?? "Someone" : "Group",
    kind: g.kind,
    emotion: g.emotion ?? null,
    text: g.text,
    at: g.at,
  }));
}

export async function leaderboard() {
  const [rows, users] = await Promise.all([store.listAttendance(), store.listUsers()]);
  const nameOf = new Map(users.map((u) => [u.id, u] as const));
  const agg = new Map<string, { secs: number; days: number }>();
  for (const r of rows) {
    const cur = agg.get(r.userId) ?? { secs: 0, days: 0 };
    cur.secs += r.workedSeconds;
    cur.days += 1;
    agg.set(r.userId, cur);
  }
  return [...agg.entries()]
    .map(([userId, v]) => ({
      user_id: userId,
      name: nameOf.get(userId)?.name ?? "Unknown",
      department: nameOf.get(userId)?.department ?? "",
      days_present: v.days,
      total_hours: Math.round((v.secs / 3600) * 10) / 10,
    }))
    .sort((a, b) => b.total_hours - a.total_hours);
}

// ------------------------------------------------------------------ //
// People management
// ------------------------------------------------------------------ //
export interface PersonRow extends User {
  faceCount: number;
  thumb?: string;
}

export async function listPeople(): Promise<PersonRow[]> {
  const [users, faces] = await Promise.all([store.listUsers(), store.listFaces()]);
  const byUser = new Map<string, FaceRecord[]>();
  for (const f of faces) {
    const arr = byUser.get(f.userId) ?? [];
    arr.push(f);
    byUser.set(f.userId, arr);
  }
  return users
    .map((u) => ({
      ...u,
      faceCount: byUser.get(u.id)?.length ?? 0,
      thumb: byUser.get(u.id)?.[0]?.imageDataUrl,
    }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function updateUser(user: User): Promise<void> {
  await store.addUser(user); // put = upsert
}

export async function removeUser(id: string): Promise<void> {
  await store.deleteUser(id);
}

// ------------------------------------------------------------------ //
// History (date range) + export
// ------------------------------------------------------------------ //
export interface HistoryRow {
  day: string;
  user_id: string;
  name: string;
  employee_id: string;
  department: string;
  check_in: string;
  check_out: string | null;
  hours: number;
  status: string;
  check_in_emotion: string | null;
  check_out_emotion: string | null;
}

export async function attendanceInRange(from: string, to: string): Promise<HistoryRow[]> {
  const [rows, users] = await Promise.all([store.listAttendance(), store.listUsers()]);
  const byId = new Map(users.map((u) => [u.id, u] as const));
  return rows
    .filter((r) => r.day >= from && r.day <= to)
    .map((r) => {
      const u = byId.get(r.userId);
      return {
        day: r.day,
        user_id: r.userId,
        name: u?.name ?? "Unknown",
        employee_id: u?.employeeId ?? "",
        department: u?.department ?? "",
        check_in: r.checkIn,
        check_out: r.checkOut ?? null,
        hours: Math.round((r.workedSeconds / 3600) * 100) / 100,
        status: r.checkOut ? r.status : "active",
        check_in_emotion: r.checkInEmotion ?? null,
        check_out_emotion: r.checkOutEmotion ?? null,
      };
    })
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.check_in < b.check_in ? 1 : -1));
}

// ------------------------------------------------------------------ //
// Analytics: trends, emotion distribution, wellbeing/mood
// ------------------------------------------------------------------ //
function lastNDays(n: number): string[] {
  const out: string[] = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setDate(d.getDate() - i);
    out.push(dayStr(x));
  }
  return out;
}

export async function attendanceTrend(days = 14) {
  const rows = await store.listAttendance();
  const byDay = new Map<string, { present: number; secs: number; completed: number }>();
  for (const r of rows) {
    const cur = byDay.get(r.day) ?? { present: 0, secs: 0, completed: 0 };
    cur.present += 1;
    if (r.checkOut) {
      cur.secs += r.workedSeconds;
      cur.completed += 1;
    }
    byDay.set(r.day, cur);
  }
  return lastNDays(days).map((day) => {
    const v = byDay.get(day);
    return {
      day,
      present: v?.present ?? 0,
      avgHours: v && v.completed ? Math.round((v.secs / 3600 / v.completed) * 10) / 10 : 0,
    };
  });
}

const MOOD_SCORE: Record<string, number> = {
  happy: 1, surprise: 0.5, neutral: 0, contempt: -0.3,
  disgust: -0.7, fear: -0.7, sad: -1, angry: -1,
};

export async function emotionDistribution() {
  const rows = await store.listAttendance();
  const counts = new Map<string, number>();
  for (const r of rows) {
    const e = r.checkInEmotion ?? "neutral";
    counts.set(e, (counts.get(e) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([emotion, count]) => ({ emotion, count }))
    .sort((a, b) => b.count - a.count);
}

export async function moodTrend(days = 14) {
  const rows = await store.listAttendance();
  const byDay = new Map<string, { sum: number; n: number }>();
  for (const r of rows) {
    if (!r.checkInEmotion) continue;
    const s = MOOD_SCORE[r.checkInEmotion] ?? 0;
    const cur = byDay.get(r.day) ?? { sum: 0, n: 0 };
    cur.sum += s;
    cur.n += 1;
    byDay.set(r.day, cur);
  }
  return lastNDays(days).map((day) => {
    const v = byDay.get(day);
    return { day, score: v && v.n ? Math.round((v.sum / v.n) * 100) / 100 : 0, count: v?.n ?? 0 };
  });
}
