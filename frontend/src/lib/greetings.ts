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

function firstName(n: string): string {
  return n.split(" ")[0];
}

// Conversational group farewell at check-out — celebrates good days, cheers up
// tired/low folks to come back fresh, and thanks anyone who did overtime.
export function greetGroupCheckout(
  people: { name: string; emotion: string; status?: string }[],
  areFriends: boolean
): string {
  const all = people.map((p) => p.name);
  const happy = people.filter((p) => sentiment(p.emotion) === "positive").map((p) => p.name);
  const low = people.filter((p) => sentiment(p.emotion) === "negative").map((p) => p.name);
  const overtimers = people.filter((p) => p.status === "overtime").map((p) => p.name);

  const parts: string[] = [];
  parts.push(
    areFriends
      ? pick([`Heading out together, ${joinNames(all)}?`, `That's a wrap for the crew — ${joinNames(all)}!`])
      : pick([`Wrapping up, ${joinNames(all)}!`, `Calling it a day, ${joinNames(all)}!`])
  );
  if (overtimers.length) {
    parts.push(pick([
      `${joinNames(overtimers)}, you really put in the hours today — thank you, that dedication doesn't go unnoticed.`,
      `${joinNames(overtimers)}, above and beyond today. Truly appreciated — now go rest, you've earned it.`,
    ]));
  }
  if (happy.length) {
    parts.push(pick([
      `${joinNames(happy)}, you're leaving on a high — sounds like a great day! Carry that feeling home.`,
      `Wow ${joinNames(happy)}, what a good day, right? Love to see you finish strong.`,
    ]));
  }
  if (low.length) {
    parts.push(pick([
      `${joinNames(low)}, today may have been a tough one — rest up tonight and come back tomorrow with fresh energy. Tomorrow's yours.`,
      `${joinNames(low)}, be kind to yourself this evening. Recharge, and let's come back tomorrow with full energy — I'm rooting for you.`,
    ]));
  }
  parts.push(pick([`See you all tomorrow!`, `Get home safe, everyone.`, `Take care of each other tonight.`]));
  return parts.join(" ");
}

// A warm, conversational group greeting. When someone is down, Aura encourages
// them directly by name AND rallies the others to keep them smiling — like a
// friend talking to the whole group, not a flat announcement.
export function greetGroup(
  people: { name: string; emotion: string }[],
  areFriends: boolean
): string {
  const all = people.map((p) => p.name);
  const happy = people.filter((p) => sentiment(p.emotion) === "positive").map((p) => p.name);
  const sad = people.filter((p) => sentiment(p.emotion) === "negative").map((p) => p.name);
  const upbeat = people.filter((p) => sentiment(p.emotion) !== "negative").map((p) => p.name);

  const parts: string[] = [];

  // 1) Greet the whole group.
  parts.push(
    areFriends
      ? pick([`The whole crew's here — ${joinNames(all)}!`, `Look who walked in together — ${joinNames(all)}!`])
      : pick([`Welcome in, ${joinNames(all)}!`, `Great to see you all, ${joinNames(all)}!`])
  );

  if (sad.length) {
    // 2) Speak directly to the person who's down, by name.
    parts.push(
      pick([
        `${joinNames(sad)}, today feels a little heavy, doesn't it? Take a breath — I'm right here, and it will get better.`,
        `${joinNames(sad)}, I can tell it's a tough one. Be gentle with yourself today — you don't have to carry it alone.`,
        `${joinNames(sad)}, whatever's weighing on you won't last forever. One step at a time, okay? You've got this.`,
      ])
    );
    // 3) Rally the upbeat ones to lift them up, by name.
    const supporters = joinNames(upbeat);
    if (supporters) {
      const who = joinNames(sad.map(firstName));
      parts.push(
        pick([
          `${supporters} — that's your mission today: keep ${who} smiling. A little laughter goes a long way.`,
          `${supporters}, wrap ${who} in some good energy today. You're the best medicine there is.`,
          `And ${supporters}, stick close to ${who} today — make sure they leave with a smile.`,
        ])
      );
    }
    parts.push(pick([`You've all got each other — that's what makes a good day.`, `Look out for one another out there.`]));
  } else if (happy.length) {
    // Everyone's upbeat — celebrate the shared energy.
    parts.push(
      pick([
        `${joinNames(happy)}, that energy is contagious — carry it through the whole day!`,
        `Love the vibe you're all bringing — keep it going, team!`,
        `You're all glowing today — go make it a great one together!`,
      ])
    );
  } else {
    parts.push(pick([`Hope you all have a smooth, good day together.`, `Wishing you a calm, productive day — all of you.`]));
  }

  return parts.join(" ");
}
