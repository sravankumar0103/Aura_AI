// Core domain types (shared by local IndexedDB store and Supabase store).

export type AttendanceStatus = "present" | "full_time" | "overtime" | "early_leave";

export interface User {
  id: string;
  employeeId: string;
  name: string;
  email?: string;
  role: string; // member / employee / student
  department?: string;
  isAdmin: boolean;
  createdAt: string; // ISO
}

export interface FaceRecord {
  id: string;
  userId: string;
  embedding: number[];
  imageDataUrl?: string; // stored face crop (local) or public URL (Supabase)
  createdAt: string;
}

export interface Attendance {
  id: string;
  userId: string;
  day: string; // YYYY-MM-DD
  checkIn: string; // ISO
  checkOut?: string; // ISO
  checkInEmotion?: string;
  checkOutEmotion?: string;
  workedSeconds: number;
  status: AttendanceStatus;
}

export interface GreetingLog {
  id: string;
  userId?: string;
  kind: "check_in" | "check_out" | "group";
  emotion?: string;
  text: string;
  at: string; // ISO
}

export interface GroupSighting {
  id: string;
  signature: string; // sorted userIds joined by ","
  day: string;
  size: number;
}
