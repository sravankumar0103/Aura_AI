// Emotion-aware greeting generation (client-side, free, no server).
// Templated by default; a free LLM can be plugged in later behind generateAI().
import type { AttendanceStatus } from "../data/types";
import { sentiment } from "./emotion";

function pick(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

function joinNames(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

export function greetCheckIn(name: string, emotion: string): string {
  const s = sentiment(emotion);
  if (s === "positive")
    return pick([
      `Hey ${name}, you look ${emotion} today — I love that energy. Let's keep it going!`,
      `Good to see you, ${name}! That smile suits you. Have a wonderful day.`,
      `Welcome in, ${name}. You're glowing today — may it last all day long.`,
    ]);
  if (s === "negative")
    return pick([
      `Hi ${name}. Rough start? Take a breath — today is a fresh page, and you've got this.`,
      `Hey ${name}, I'm here with you. Whatever it is, one step at a time — you'll be alright.`,
      `Welcome, ${name}. Sending you a little strength today. Be kind to yourself.`,
    ]);
  return pick([
    `Welcome, ${name}. Great to have you here — let's make today count.`,
    `Hey ${name}, checked in and ready. Wishing you a smooth, good day.`,
    `Good to see you, ${name}. Hope today treats you well.`,
  ]);
}

export function greetWelcomeBack(name: string, emotion: string): string {
  const s = sentiment(emotion);
  if (s === "positive")
    return pick([
      `Still glowing, ${name}! Love that energy.`,
      `Good to see you again, ${name} — you're radiating today!`,
      `That smile hasn't faded, ${name}. Keep shining!`,
    ]);
  if (s === "negative")
    return pick([
      `Hang in there, ${name}. I'm rooting for you today.`,
      `Take it easy, ${name} — brighter moments are on the way.`,
      `You've got this, ${name}. One step at a time.`,
    ]);
  return pick([
    `Good to see you, ${name}.`,
    `Hope your day's going well, ${name}.`,
    `You're doing great, ${name} — keep it up.`,
  ]);
}

export function greetCheckOut(
  name: string,
  workedHours: number,
  status: AttendanceStatus
): string {
  if (status === "overtime")
    return pick([
      `Wow ${name}, ${workedHours.toFixed(1)} hours today — that's real dedication. Thank you, now go rest!`,
      `${name}, you went above and beyond today. Truly appreciated. Head home and recharge.`,
    ]);
  if (status === "early_leave")
    return pick([
      `Heading out early, ${name}? That's okay — take care of yourself and see you tomorrow.`,
      `Take care, ${name}. Hope everything's alright. Rest up and come back strong.`,
    ]);
  return pick([
    `Great work today, ${name} — a solid ${workedHours.toFixed(1)} hours. Have a restful evening!`,
    `That's a wrap, ${name}. Nicely done today. See you tomorrow!`,
  ]);
}

export function greetGroup(
  people: { name: string; emotion: string }[],
  areFriends: boolean
): string {
  const names = people.map((p) => p.name);
  const sad = people.filter((p) => sentiment(p.emotion) === "negative").map((p) => p.name);
  const who = joinNames(names);
  const opener = areFriends ? "The squad's here" : "Welcome in";
  if (sad.length) {
    const others = joinNames(names.filter((n) => !sad.includes(n)));
    return `${opener}, ${who}! ${joinNames(sad)}, looks like a tough day — ${others}, let's make sure they smile today. You've all got each other.`;
  }
  return `${opener}, ${who}! Great to see you all together — have an amazing day, team!`;
}
