import { useCallback, useEffect, useRef, useState } from "react";
import { AuraMark } from "../components/AuraLogo";
import { emotionMeta } from "../lib/emotion";
import { faceEngine } from "../lib/faceEngine";
import { getSettings } from "../lib/settings";
import { speak } from "../lib/tts";
import { store } from "../data";
import {
  greetCheckIn,
  greetCheckOut,
  greetGroup,
  greetGroupCheckout,
  isFriendGroup,
  logGreeting,
  recordEvent,
  recordSighting,
} from "../data/service";
import type { User } from "../data/types";

type RenderFace = {
  box: [number, number, number, number];
  name: string;
  known: boolean;
  emotion: string;
  score: number;
  spoof: boolean;
};
type Greeting = { text: string; name: string; emotion: string; kind: string };

const PROCESS_INTERVAL = 2000; // ms between attendance/greeting checks per person
const MIN_DETECT_GAP = 250; // ms floor between detections
const GROUP_WINDOW = 1500; // ms to wait and batch people arriving/leaving together

export default function Kiosk() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const runningRef = useRef(false);
  const enrolledRef = useRef<{ userId: string; embedding: number[] }[]>([]);
  const usersRef = useRef<Map<string, User>>(new Map());
  const lastProcessed = useRef<Map<string, number>>(new Map());
  const lastGreet = useRef<Map<string, number>>(new Map());
  const modeRef = useRef<"in" | "out">("in");
  const spokenRef = useRef<string>("");
  // Buffers so people arriving/leaving within a short window are greeted as a group.
  const pendingIn = useRef<Map<string, { user: User; emotion: string }>>(new Map());
  const pendingOut = useRef<Map<string, { user: User; emotion: string; workedHours: number; status: string }>>(new Map());
  const flushInTimer = useRef<number | null>(null);
  const flushOutTimer = useRef<number | null>(null);

  const [mode, setMode] = useState<"in" | "out">("in");
  const [phase, setPhase] = useState<"idle" | "loading" | "running">("idle");
  const [loadingMsg, setLoadingMsg] = useState("Warming up Aura…");
  const [faces, setFaces] = useState<RenderFace[]>([]);
  const [size, setSize] = useState({ w: 960, h: 540 });
  const [greeting, setGreeting] = useState<Greeting | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setModeSafe = (m: "in" | "out") => {
    modeRef.current = m;
    setMode(m);
  };

  const loadEnrolled = useCallback(async () => {
    const [faces, users] = await Promise.all([store.listFaces(), store.listUsers()]);
    enrolledRef.current = faces.map((f) => ({ userId: f.userId, embedding: f.embedding }));
    usersRef.current = new Map(users.map((u) => [u.id, u] as const));
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setPhase("loading");
    try {
      setLoadingMsg("Loading AI models…");
      await faceEngine.init();
      setLoadingMsg("Loading enrolled faces…");
      await loadEnrolled();
      setLoadingMsg("Starting camera…");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: "user" },
        audio: false,
      });
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setPhase("running");
      runningRef.current = true;
      loop();
    } catch (e: any) {
      setError(e?.message?.includes("Permission") || e?.name === "NotAllowedError"
        ? "Camera access is required. Please allow it and try again."
        : "Could not start the camera or models. Check your connection and try again.");
      setPhase("idle");
    }
  }, [loadEnrolled]);

  const loop = async () => {
    const video = videoRef.current;
    if (!runningRef.current || !video) return;
    const t0 = performance.now();
    try {
      const detected = await faceEngine.detect(video);
      const settings = getSettings();
      const now = Date.now();
      const rendered: RenderFace[] = [];

      for (const f of detected) {
        const spoof = settings.requireLiveness && !f.live;
        const m = spoof
          ? null
          : faceEngine.match(f.embedding, enrolledRef.current, settings.matchThreshold);
        const user = m ? usersRef.current.get(m.userId) : undefined;
        rendered.push({
          box: f.box,
          name: user?.name ?? (spoof ? "Spoof?" : "Unknown"),
          known: !!user,
          emotion: f.emotion,
          score: m?.score ?? 0,
          spoof,
        });

        if (!user) continue;
        const lastP = lastProcessed.current.get(user.id) ?? 0;
        if (now - lastP < PROCESS_INTERVAL) continue;
        lastProcessed.current.set(user.id, now);

        const ev = await recordEvent(user.id, f.emotion, modeRef.current);
        // check_in / check_out each fire only ONCE per day (the state machine
        // guarantees it), so they don't need a cooldown — buffer them for grouping.
        if (ev.type === "check_in") {
          pendingIn.current.set(user.id, { user, emotion: f.emotion });
          scheduleFlushIn();
        } else if (ev.type === "check_out") {
          pendingOut.current.set(user.id, { user, emotion: f.emotion, workedHours: ev.workedHours, status: ev.status });
          scheduleFlushOut();
        } else if (ev.type === "not_checked_in" && canGreet(user.id, now)) {
          announce({
            text: `Hi ${user.name}, I don't see a check-in from you today. Did you forget this morning?`,
            name: user.name, emotion: f.emotion, kind: "not_checked_in",
          });
        }
      }

      setFaces(rendered);
    } catch {
      /* transient frame error — keep going */
    }
    const elapsed = performance.now() - t0;
    const wait = Math.max(0, MIN_DETECT_GAP - elapsed);
    if (runningRef.current) setTimeout(() => requestAnimationFrame(loop), wait);
  };

  const canGreet = (userId: string, now: number) => {
    const cd = getSettings().greetCooldownSeconds * 1000;
    if (now - (lastGreet.current.get(userId) ?? 0) >= cd) {
      lastGreet.current.set(userId, now);
      return true;
    }
    return false;
  };

  const scheduleFlushIn = () => {
    if (flushInTimer.current) clearTimeout(flushInTimer.current);
    flushInTimer.current = window.setTimeout(flushIn, GROUP_WINDOW);
  };
  const scheduleFlushOut = () => {
    if (flushOutTimer.current) clearTimeout(flushOutTimer.current);
    flushOutTimer.current = window.setTimeout(flushOut, GROUP_WINDOW);
  };

  const flushIn = async () => {
    const people = [...pendingIn.current.values()];
    pendingIn.current.clear();
    if (!people.length) return;
    if (people.length >= 2) {
      const ids = people.map((p) => p.user.id);
      await recordSighting(ids);
      const friends = await isFriendGroup(ids);
      const text = greetGroup(people.map((p) => ({ name: p.user.name, emotion: p.emotion })), friends);
      announce({ text, name: people.map((p) => p.user.name).join(", "), emotion: people[0].emotion, kind: "group" });
      await logGreeting("group", text);
    } else {
      const { user, emotion } = people[0];
      const text = greetCheckIn(user.name, emotion);
      announce({ text, name: user.name, emotion, kind: "check_in" });
      await logGreeting("check_in", text, user.id, emotion);
    }
  };

  const flushOut = async () => {
    const people = [...pendingOut.current.values()];
    pendingOut.current.clear();
    if (!people.length) return;
    if (people.length >= 2) {
      const friends = await isFriendGroup(people.map((p) => p.user.id));
      const text = greetGroupCheckout(
        people.map((p) => ({ name: p.user.name, emotion: p.emotion, status: p.status })),
        friends
      );
      announce({ text, name: people.map((p) => p.user.name).join(", "), emotion: people[0].emotion, kind: "group" });
      await logGreeting("group", text);
    } else {
      const { user, emotion, workedHours, status } = people[0];
      const text = greetCheckOut(user.name, workedHours, status as any);
      announce({ text, name: user.name, emotion, kind: "check_out" });
      await logGreeting("check_out", text, user.id, emotion);
    }
  };

  const announce = (g: Greeting) => {
    if (g.text === spokenRef.current) return;
    spokenRef.current = g.text;
    setGreeting(g);
    speak(g.text);
    setTimeout(() => setGreeting((cur) => (cur?.text === g.text ? null : cur)), 8000);
  };

  // Track displayed video size for overlay mapping.
  useEffect(() => {
    const update = () => {
      const v = videoRef.current;
      if (v) setSize({ w: v.clientWidth, h: v.clientHeight });
    };
    update();
    window.addEventListener("resize", update);
    const iv = setInterval(update, 500);
    return () => {
      window.removeEventListener("resize", update);
      clearInterval(iv);
    };
  }, [phase]);

  useEffect(() => () => {
    runningRef.current = false;
    if (flushInTimer.current) clearTimeout(flushInTimer.current);
    if (flushOutTimer.current) clearTimeout(flushOutTimer.current);
    const s = videoRef.current?.srcObject as MediaStream | undefined;
    s?.getTracks().forEach((t) => t.stop());
  }, []);

  const v = videoRef.current;
  const scaleX = v && v.videoWidth ? size.w / v.videoWidth : 1;
  const scaleY = v && v.videoHeight ? size.h / v.videoHeight : 1;

  return (
    <div className="animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-700">Attendance</h1>
          <p className="text-[var(--text-dim)] text-sm mt-1">
            Step in front of the camera — Aura recognizes you, reads the room, and marks your attendance.
          </p>
        </div>
        {phase === "running" && <ModeToggle mode={mode} onChange={setModeSafe} />}
      </div>

      <div className="relative rounded-2xl overflow-hidden glass-strong" style={{ aspectRatio: "16 / 9" }}>
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: "scaleX(-1)" }} playsInline muted />

        {faces.map((f, i) => {
          const [x, y, w, h] = f.box;
          const meta = emotionMeta(f.emotion);
          const color = f.spoof ? "#FB7185" : f.known ? meta.color : "#6b7080";
          return (
            <div key={i} className="absolute pointer-events-none transition-all duration-150"
              style={{ left: size.w - (x + w) * scaleX, top: y * scaleY, width: w * scaleX, height: h * scaleY }}>
              <div className="w-full h-full rounded-xl"
                style={{ border: `2px solid ${color}`, boxShadow: `0 0 24px ${f.spoof ? "rgba(251,113,133,0.5)" : meta.glow}` }} />
              <div className="absolute -top-8 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-600 whitespace-nowrap"
                style={{ background: "rgba(10,11,15,0.85)", border: `1px solid ${color}`, color: "#fff" }}>
                <span>{f.name}</span>
                {f.known && !f.spoof && <span style={{ color }}>{meta.emoji} {f.emotion}</span>}
                {f.spoof && <span style={{ color }}>photo blocked</span>}
              </div>
            </div>
          );
        })}

        {phase !== "running" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[rgba(10,11,15,0.72)]">
            <AuraMark size={72} spin />
            <div className="text-center max-w-sm">
              <div className="font-display text-xl font-600">
                {phase === "loading" ? loadingMsg : "Ready when you are"}
              </div>
              <div className="text-[var(--text-dim)] text-sm mt-1">
                {phase === "loading"
                  ? "First load fetches the AI models (a few seconds)."
                  : error ?? "Everything runs on this device — private and fast."}
              </div>
            </div>
            {phase === "idle" && <button className="btn btn-primary" onClick={start}>Start camera</button>}
          </div>
        )}

        {phase === "running" && (
          <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1.5 rounded-full text-xs font-600"
            style={{ background: "rgba(10,11,15,0.7)", border: "1px solid var(--border)" }}>
            <span className="w-2 h-2 rounded-full bg-[var(--mint)] animate-pulse-soft" />
            On device
          </div>
        )}

        {greeting && (
          <div className="absolute bottom-0 inset-x-0 p-5 md:p-7 animate-fade-up"
            style={{ background: "linear-gradient(to top, rgba(10,11,15,0.95), rgba(10,11,15,0.6) 60%, transparent)" }}>
            <div className="max-w-3xl">
              <div className="flex items-center gap-2 mb-2">
                <AuraMark size={22} />
                <span className="text-xs uppercase tracking-[0.2em] text-[var(--text-dim)]">
                  Aura · {greeting.kind === "group" ? "greeting everyone" : greeting.name}
                </span>
              </div>
              <p className="font-display text-xl md:text-3xl font-600 leading-snug">{greeting.text}</p>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-[var(--text-faint)] mt-4">
        Toggle <span className="text-[var(--text-dim)]">Leaving</span> when checking out so Aura logs your hours.
      </p>
    </div>
  );
}

function ModeToggle({ mode, onChange }: { mode: "in" | "out"; onChange: (m: "in" | "out") => void }) {
  return (
    <div className="flex p-1 rounded-xl glass text-sm font-600">
      {(["in", "out"] as const).map((m) => (
        <button key={m} onClick={() => onChange(m)}
          className={`px-4 py-2 rounded-lg transition-all ${mode === m ? "text-[#14101f]" : "text-[var(--text-dim)] hover:text-white"}`}
          style={mode === m ? { background: "var(--aura)" } : {}}>
          {m === "in" ? "Arriving" : "Leaving"}
        </button>
      ))}
    </div>
  );
}
