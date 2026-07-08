// Lightweight wrapper around the browser Web Speech API for Aura's voice.

let preferred: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  if (!voices.length) return null;
  // Prefer a natural-sounding English voice.
  const wishlist = [
    "Google UK English Female",
    "Microsoft Aria",
    "Samantha",
    "Google US English",
    "Microsoft Zira",
  ];
  for (const name of wishlist) {
    const v = voices.find((v) => v.name.includes(name));
    if (v) return v;
  }
  return voices.find((v) => v.lang.startsWith("en")) ?? voices[0];
}

if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    preferred = pickVoice();
  };
  preferred = pickVoice();
}

export function speak(text: string) {
  if (!text || typeof window === "undefined" || !window.speechSynthesis) return;
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = preferred ?? pickVoice();
  u.rate = 1.0;
  u.pitch = 1.02;
  u.volume = 1;
  synth.speak(u);
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
}
