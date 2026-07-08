import { useEffect, useRef, useState, useCallback } from "react";
import { emotionMeta } from "../lib/emotion";
import { speak } from "../lib/tts";
import { AuraMark } from "../components/AuraLogo";

const PROC_W = 480; // width we downscale frames to before sending
const FRAME_MS = 700; // ~1.4 fps — smooth enough, easy on CPU

type Face = {
  box: [number, number, number, number];
  name: string;
  known: boolean;
  emotion: string;
  score: number;
};
type Greeting = { text: string; name: string; emotion: string; kind: string };

export default function Kiosk() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const procDims = useRef({ w: PROC_W, h: PROC_W * 0.75 });
  const modeRef = useRef<"in" | "out">("in");

  const [mode, setMode] = useState<"in" | "out">("in");
  const [running, setRunning] = useState(false);
  const [connected, setConnected] = useState(false);
  const [faces, setFaces] = useState<Face[]>([]);
  const [size, setSize] = useState({ w: 960, h: 540 });
  const [greeting, setGreeting] = useState<Greeting | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setModeSafe = (m: "in" | "out") => {
    modeRef.current = m;
    setMode(m);
    wsRef.current?.send(JSON.stringify({ type: "mode", mode: m }));
  };

  // --- start camera + socket ---
  const start = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: "user" },
        audio: false,
      });
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      procDims.current = {
        w: PROC_W,
        h: Math.round((PROC_W * video.videoHeight) / video.videoWidth),
      };
      setRunning(true);
      openSocket();
    } catch (e: any) {
      setError("Camera access is required. Please allow it and try again.");
    }
  }, []);

  const openSocket = () => {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/ws/kiosk`);
    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify({ type: "mode", mode: modeRef.current }));
    };
    ws.onclose = () => setConnected(false);
    ws.onmessage = (ev) => handleResult(JSON.parse(ev.data));
    wsRef.current = ws;
  };

  const lastSpoken = useRef<string>("");
  const handleResult = (data: any) => {
    if (data.faces) setFaces(data.faces);
    const g = data.group;
    if (g?.greeting) announce({ text: g.greeting, name: g.members?.join(", "), emotion: g.emotions?.[0] ?? "neutral", kind: "group" });
    for (const ev of data.events ?? []) {
      if (ev.greeting) announce({ text: ev.greeting, name: ev.name, emotion: ev.emotion, kind: ev.type });
    }
  };

  const announce = (g: Greeting) => {
    if (g.text === lastSpoken.current) return;
    lastSpoken.current = g.text;
    setGreeting(g);
    speak(g.text);
    setTimeout(() => setGreeting((cur) => (cur?.text === g.text ? null : cur)), 8000);
  };

  // --- frame sender ---
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const ws = wsRef.current;
      const video = videoRef.current;
      const canvas = captureRef.current;
      if (!ws || ws.readyState !== 1 || !video || !canvas || video.readyState < 2) return;
      const { w, h } = procDims.current;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(video, 0, 0, w, h);
      ws.send(JSON.stringify({ type: "frame", mode: modeRef.current, image: canvas.toDataURL("image/jpeg", 0.7) }));
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [running]);

  // --- track displayed video size for overlay mapping ---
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
  }, [running]);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
      const s = videoRef.current?.srcObject as MediaStream | undefined;
      s?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const scaleX = size.w / procDims.current.w;
  const scaleY = size.h / procDims.current.h;

  return (
    <div className="animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-700">Attendance Kiosk</h1>
          <p className="text-[var(--text-dim)] text-sm mt-1">
            Step in front of the camera — Aura will greet you and mark your attendance.
          </p>
        </div>
        {running && <ModeToggle mode={mode} onChange={setModeSafe} />}
      </div>

      <div className="relative rounded-2xl overflow-hidden glass-strong" style={{ aspectRatio: "16 / 9" }}>
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: "scaleX(-1)" }}
          playsInline
          muted
        />
        <canvas ref={captureRef} className="hidden" />

        {/* Face overlays */}
        {faces.map((f, i) => {
          const [x1, y1, x2, y2] = f.box;
          const w = (x2 - x1) * scaleX;
          const h = (y2 - y1) * scaleY;
          const top = y1 * scaleY;
          const left = size.w - x2 * scaleX; // mirrored
          const meta = emotionMeta(f.emotion);
          const color = f.known ? meta.color : "#6b7080";
          return (
            <div key={i} className="absolute pointer-events-none transition-all duration-200"
              style={{ left, top, width: w, height: h }}>
              <div className="w-full h-full rounded-xl"
                style={{ border: `2px solid ${color}`, boxShadow: `0 0 0 1px rgba(0,0,0,0.3), 0 0 24px ${meta.glow}` }} />
              <div className="absolute -top-8 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-600 whitespace-nowrap"
                style={{ background: "rgba(10,11,15,0.85)", border: `1px solid ${color}`, color: "#fff" }}>
                <span>{f.known ? f.name : "Unknown"}</span>
                {f.known && <span style={{ color }}>{meta.emoji} {f.emotion}</span>}
              </div>
            </div>
          );
        })}

        {/* Idle / start state */}
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[rgba(10,11,15,0.7)]">
            <AuraMark size={72} spin />
            <div className="text-center">
              <div className="font-display text-xl font-600">Ready when you are</div>
              <div className="text-[var(--text-dim)] text-sm mt-1 max-w-sm">
                {error ?? "Aura needs your camera to recognize faces and read the room."}
              </div>
            </div>
            <button className="btn btn-primary" onClick={start}>Start camera</button>
          </div>
        )}

        {/* Connection pill */}
        {running && (
          <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1.5 rounded-full text-xs font-600"
            style={{ background: "rgba(10,11,15,0.7)", border: "1px solid var(--border)" }}>
            <span className={`w-2 h-2 rounded-full ${connected ? "bg-[var(--mint)] animate-pulse-soft" : "bg-[var(--coral)]"}`} />
            {connected ? "Live" : "Connecting…"}
          </div>
        )}

        {/* Greeting banner */}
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
              <p className="font-display text-xl md:text-3xl font-600 leading-snug">
                {greeting.text}
              </p>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-[var(--text-faint)] mt-4">
        Tip: toggle <span className="text-[var(--text-dim)]">Leaving</span> when checking out so Aura logs your hours.
      </p>
    </div>
  );
}

function ModeToggle({ mode, onChange }: { mode: "in" | "out"; onChange: (m: "in" | "out") => void }) {
  return (
    <div className="flex p-1 rounded-xl glass text-sm font-600">
      {(["in", "out"] as const).map((m) => (
        <button
          key={m}
          onClick={() => onChange(m)}
          className={`px-4 py-2 rounded-lg transition-all ${
            mode === m ? "text-[#14101f]" : "text-[var(--text-dim)] hover:text-white"
          }`}
          style={mode === m ? { background: "var(--aura)" } : {}}
        >
          {m === "in" ? "Arriving" : "Leaving"}
        </button>
      ))}
    </div>
  );
}
