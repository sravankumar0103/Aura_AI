// Browser-side face AI powered by @vladmandic/human.
// Runs entirely on the device (WebGL/WebGPU) — detection, recognition
// embeddings, emotion, and anti-spoof/liveness. No server involved.

import type { Human as HumanClass, Config } from "@vladmandic/human";

export type DetectedFace = {
  box: [number, number, number, number]; // x, y, width, height (source px)
  embedding: number[];
  emotion: string;
  emotionScore: number;
  realScore: number; // anti-spoof: 1 = real face, 0 = photo/screen
  live: boolean; // passed liveness/anti-spoof
  faceScore: number; // detector confidence
};

// Models are self-hosted in /public/models (served from our own origin —
// reliable, fast, and works on Vercel with no external CDN dependency).
const MODEL_BASE = "/models/";

// Recognition match threshold (Human similarity, 0..1). Higher = stricter.
export const MATCH_THRESHOLD = 0.5;
// Anti-spoof: minimum "real" score to accept a live person.
export const LIVENESS_THRESHOLD = 0.5;

const humanConfig: Partial<Config> = {
  modelBasePath: MODEL_BASE,
  backend: "humangl",
  cacheSensitivity: 0,
  warmup: "none",
  filter: { enabled: true, equalization: false },
  face: {
    enabled: true,
    detector: { rotation: false, maxDetected: 10, minConfidence: 0.35, return: false },
    mesh: { enabled: true },
    iris: { enabled: false },
    description: { enabled: true }, // 1024-d recognition embedding
    emotion: { enabled: true },
    antispoof: { enabled: true },
    liveness: { enabled: true },
  },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  gesture: { enabled: false },
  segmentation: { enabled: false },
};

class FaceEngine {
  private human: HumanClass | null = null;
  private loading: Promise<void> | null = null;
  ready = false;

  /** Load models once (lazily). Safe to call repeatedly. */
  init(): Promise<void> {
    if (this.ready) return Promise.resolve();
    if (this.loading) return this.loading;
    this.loading = (async () => {
      try {
        const { Human } = await import("@vladmandic/human");
        const human = new Human(humanConfig);
        await human.load();
        await human.warmup();
        this.human = human;
        this.ready = true;
      } catch (e) {
        this.loading = null; // allow a retry after a failure
        throw e;
      }
    })();
    return this.loading;
  }

  private toFace(f: any): DetectedFace {
    const emotions = (f.emotion ?? []) as { score: number; emotion: string }[];
    const top = emotions.length
      ? emotions.reduce((a, b) => (b.score > a.score ? b : a))
      : { score: 0, emotion: "neutral" };
    const realScore = typeof f.real === "number" ? f.real : 1;
    const liveScore = typeof f.live === "number" ? f.live : 1;
    return {
      box: f.box as [number, number, number, number],
      embedding: (f.embedding as number[]) ?? [],
      emotion: top.emotion,
      emotionScore: top.score,
      realScore,
      live: realScore >= LIVENESS_THRESHOLD && liveScore >= LIVENESS_THRESHOLD,
      faceScore: f.faceScore ?? f.score ?? 0,
    };
  }

  /** Detect all faces in a video/canvas/image frame. */
  async detect(input: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement): Promise<DetectedFace[]> {
    if (!this.human) await this.init();
    const res = await this.human!.detect(input);
    const faces = (res.face ?? [])
      .filter((f: any) => Array.isArray(f.embedding) && f.embedding.length > 0)
      .map((f: any) => this.toFace(f));
    // Largest (closest) faces first.
    faces.sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]);
    return faces;
  }

  /** Similarity between two face descriptors (0..1). Uses Human's tuned
   *  metric (built for these descriptors — cleanly separates people); falls
   *  back to cosine only if unavailable. */
  similarity(a: number[], b: number[]): number {
    const match = (this.human as any)?.match;
    if (match && typeof match.similarity === "function") {
      try {
        const s = match.similarity(a, b);
        if (typeof s === "number" && !Number.isNaN(s)) return s;
      } catch {
        /* fall through to cosine */
      }
    }
    const n = Math.min(a.length, b.length);
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < n; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    if (na === 0 || nb === 0) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  /** Best match among enrolled embeddings, or null if below threshold. */
  match(
    embedding: number[],
    enrolled: { userId: string; embedding: number[] }[],
    threshold = MATCH_THRESHOLD
  ): { userId: string; score: number } | null {
    let best: { userId: string; score: number } | null = null;
    for (const e of enrolled) {
      const score = this.similarity(embedding, e.embedding);
      if (!best || score > best.score) best = { userId: e.userId, score };
    }
    if (best && best.score >= threshold) return best;
    return null;
  }
}

export const faceEngine = new FaceEngine();
