export type EmotionMeta = { color: string; emoji: string; glow: string };

const MAP: Record<string, EmotionMeta> = {
  happy: { color: "#5EE6B8", emoji: "😄", glow: "rgba(94,230,184,0.55)" },
  surprise: { color: "#F5B968", emoji: "😲", glow: "rgba(245,185,104,0.55)" },
  neutral: { color: "#8B93A7", emoji: "😐", glow: "rgba(139,147,167,0.4)" },
  sad: { color: "#5EB8F0", emoji: "😔", glow: "rgba(94,184,240,0.55)" },
  angry: { color: "#FB7185", emoji: "😠", glow: "rgba(251,113,133,0.55)" },
  fear: { color: "#C084FC", emoji: "😨", glow: "rgba(192,132,252,0.55)" },
  disgust: { color: "#A3B18A", emoji: "😖", glow: "rgba(163,177,138,0.5)" },
  contempt: { color: "#D4A373", emoji: "😏", glow: "rgba(212,163,115,0.5)" },
};

export function emotionMeta(e?: string): EmotionMeta {
  return MAP[(e ?? "neutral").toLowerCase()] ?? MAP.neutral;
}

const POSITIVE = new Set(["happy", "surprise"]);
const NEGATIVE = new Set(["sad", "angry", "fear", "disgust"]);

export function sentiment(emotion?: string): "positive" | "negative" | "neutral" {
  const e = (emotion ?? "neutral").toLowerCase();
  if (POSITIVE.has(e)) return "positive";
  if (NEGATIVE.has(e)) return "negative";
  return "neutral";
}

export function statusMeta(status: string): { label: string; color: string } {
  switch (status) {
    case "overtime":
      return { label: "Overtime", color: "#F5B968" };
    case "full_time":
      return { label: "Full day", color: "#5EE6B8" };
    case "early_leave":
      return { label: "Left early", color: "#FB7185" };
    case "active":
      return { label: "Active now", color: "#8B7BF0" };
    default:
      return { label: "Present", color: "#5EB8F0" };
  }
}
