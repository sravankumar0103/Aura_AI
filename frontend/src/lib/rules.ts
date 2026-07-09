// Attendance rules: workday classification and date helpers.
import type { AttendanceStatus } from "../data/types";
import { getSettings } from "./settings";

export function classifyStatus(workedHours: number): AttendanceStatus {
  const s = getSettings();
  if (workedHours >= s.overtimeThresholdHours) return "overtime";
  if (workedHours >= s.workdayHours) return "full_time";
  return "early_leave";
}

/** Local YYYY-MM-DD for a date (defaults to now). */
export function dayStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function hoursBetween(start: string, end: string): number {
  return (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000;
}
