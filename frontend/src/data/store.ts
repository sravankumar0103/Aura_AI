// Storage abstraction. Implemented by the local IndexedDB store now and a
// Supabase store later — the rest of the app only depends on this interface.
import type { Attendance, FaceRecord, GreetingLog, GroupSighting, User } from "./types";

export interface DataStore {
  // Users
  listUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
  getUserByEmployeeId(employeeId: string): Promise<User | undefined>;
  addUser(user: User): Promise<void>;
  deleteUser(id: string): Promise<void>;

  // Faces
  listFaces(): Promise<FaceRecord[]>;
  listFacesForUser(userId: string): Promise<FaceRecord[]>;
  addFace(face: FaceRecord): Promise<void>;

  // Attendance
  getAttendance(userId: string, day: string): Promise<Attendance | undefined>;
  putAttendance(a: Attendance): Promise<void>;
  listAttendanceByDay(day: string): Promise<Attendance[]>;
  listAttendance(): Promise<Attendance[]>;

  // Greetings
  addGreeting(g: GreetingLog): Promise<void>;
  listGreetings(limit?: number): Promise<GreetingLog[]>;

  // Group sightings
  addSighting(s: GroupSighting): Promise<void>;
  listSightings(): Promise<GroupSighting[]>;

  // Maintenance
  clearAll(): Promise<void>;
  clearAttendance(): Promise<void>; // wipe attendance/greetings/sightings, keep people
}

export function uid(): string {
  return (crypto as any).randomUUID
    ? crypto.randomUUID()
    : "id-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}
