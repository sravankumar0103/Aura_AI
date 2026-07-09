// IndexedDB implementation of DataStore (instant, offline, no account needed).
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { DataStore } from "./store";
import type { Attendance, FaceRecord, GreetingLog, GroupSighting, User } from "./types";

interface AuraDB extends DBSchema {
  users: { key: string; value: User; indexes: { employeeId: string } };
  faces: { key: string; value: FaceRecord; indexes: { userId: string } };
  attendance: {
    key: string;
    value: Attendance;
    indexes: { day: string; user_day: [string, string] };
  };
  greetings: { key: string; value: GreetingLog; indexes: { at: string } };
  sightings: { key: string; value: GroupSighting; indexes: { signature: string } };
}

let dbp: Promise<IDBPDatabase<AuraDB>> | null = null;

function db() {
  if (!dbp) {
    dbp = openDB<AuraDB>("aura", 1, {
      upgrade(d) {
        const users = d.createObjectStore("users", { keyPath: "id" });
        users.createIndex("employeeId", "employeeId", { unique: true });
        const faces = d.createObjectStore("faces", { keyPath: "id" });
        faces.createIndex("userId", "userId");
        const att = d.createObjectStore("attendance", { keyPath: "id" });
        att.createIndex("day", "day");
        att.createIndex("user_day", ["userId", "day"], { unique: true });
        const gr = d.createObjectStore("greetings", { keyPath: "id" });
        gr.createIndex("at", "at");
        const si = d.createObjectStore("sightings", { keyPath: "id" });
        si.createIndex("signature", "signature");
      },
    });
  }
  return dbp;
}

export const localStore: DataStore = {
  async listUsers() {
    return (await db()).getAll("users");
  },
  async getUser(id) {
    return (await db()).get("users", id);
  },
  async getUserByEmployeeId(employeeId) {
    return (await db()).getFromIndex("users", "employeeId", employeeId);
  },
  async addUser(user) {
    await (await db()).put("users", user);
  },
  async deleteUser(id) {
    const d = await db();
    const tx = d.transaction(["users", "faces", "attendance"], "readwrite");
    await tx.objectStore("users").delete(id);
    const faceKeys = await tx.objectStore("faces").index("userId").getAllKeys(id);
    for (const k of faceKeys) await tx.objectStore("faces").delete(k);
    // Attendance rows for the user
    const all = await tx.objectStore("attendance").getAll();
    for (const a of all) if (a.userId === id) await tx.objectStore("attendance").delete(a.id);
    await tx.done;
  },

  async listFaces() {
    return (await db()).getAll("faces");
  },
  async listFacesForUser(userId) {
    return (await db()).getAllFromIndex("faces", "userId", userId);
  },
  async addFace(face) {
    await (await db()).put("faces", face);
  },

  async getAttendance(userId, day) {
    return (await db()).getFromIndex("attendance", "user_day", [userId, day]);
  },
  async putAttendance(a) {
    await (await db()).put("attendance", a);
  },
  async listAttendanceByDay(day) {
    return (await db()).getAllFromIndex("attendance", "day", day);
  },
  async listAttendance() {
    return (await db()).getAll("attendance");
  },

  async addGreeting(g) {
    await (await db()).put("greetings", g);
  },
  async listGreetings(limit = 50) {
    const all = await (await db()).getAllFromIndex("greetings", "at");
    return all.reverse().slice(0, limit);
  },

  async addSighting(s) {
    await (await db()).put("sightings", s);
  },
  async listSightings() {
    return (await db()).getAll("sightings");
  },

  async clearAll() {
    const d = await db();
    for (const name of ["users", "faces", "attendance", "greetings", "sightings"] as const) {
      await d.clear(name);
    }
  },

  async clearAttendance() {
    const d = await db();
    for (const name of ["attendance", "greetings", "sightings"] as const) {
      await d.clear(name);
    }
  },
};
