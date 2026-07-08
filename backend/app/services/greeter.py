"""Emotion-aware greeting generation.

Uses Claude when an API key is configured, otherwise falls back to hand-written
templates so the product is fully functional with zero configuration.
"""
from __future__ import annotations

import random

from ..config import settings
from .emotion import sentiment

_client = None


def _get_client():
    global _client
    if _client is None and settings.has_ai:
        import anthropic

        _client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    return _client


def _ai(prompt: str, max_tokens: int = 120) -> str | None:
    client = _get_client()
    if client is None:
        return None
    try:
        msg = client.messages.create(
            model=settings.greeting_model,
            max_tokens=max_tokens,
            system=(
                "You are Aura, a warm, emotionally-intelligent attendance assistant "
                "in an office/classroom. You speak ONE short spoken-aloud line (max ~30 "
                "words). Be genuine and specific, never robotic or corny. No emojis, no "
                "quotes, no stage directions — just the sentence Aura says out loud."
            ),
            messages=[{"role": "user", "content": prompt}],
        )
        return msg.content[0].text.strip()
    except Exception as e:  # noqa: BLE001
        print(f"[greeter] AI call failed, using template: {e}")
        return None


# ---------------------------------------------------------------------- #
# Individual check-in
# ---------------------------------------------------------------------- #
def greet_checkin(name: str, emotion: str) -> str:
    prompt = (
        f"{name} just checked in. Their detected facial emotion is '{emotion}'. "
        "Greet them by name. If they seem happy/positive, celebrate it and wish it "
        "lasts. If they seem sad/down/angry/afraid, gently encourage and lift them. "
        "If neutral, be warm and welcoming."
    )
    ai = _ai(prompt)
    if ai:
        return ai
    return _template_checkin(name, emotion)


def _template_checkin(name: str, emotion: str) -> str:
    s = sentiment(emotion)
    if s == "positive":
        return random.choice([
            f"Hey {name}, you look {emotion} today — I love that energy. Let's keep it going!",
            f"Good to see you, {name}! That smile suits you. Have a wonderful day.",
            f"Welcome in, {name}. You're glowing today — may it last all day long.",
        ])
    if s == "negative":
        return random.choice([
            f"Hi {name}. Rough start? Take a breath — today is a fresh page, and you've got this.",
            f"Hey {name}, I'm here with you. Whatever it is, one step at a time — you'll be alright.",
            f"Welcome, {name}. Sending you a little strength today. Be kind to yourself.",
        ])
    return random.choice([
        f"Welcome, {name}. Great to have you here — let's make today count.",
        f"Hey {name}, checked in and ready. Wishing you a smooth, good day.",
        f"Good to see you, {name}. Hope today treats you well.",
    ])


# ---------------------------------------------------------------------- #
# Check-out (uses worked hours + rules)
# ---------------------------------------------------------------------- #
def greet_checkout(name: str, emotion: str, worked_hours: float, status: str) -> str:
    prompt = (
        f"{name} is checking out after {worked_hours:.1f} hours. Status: {status} "
        f"(overtime = worked a lot, full_time = a solid day, early_leave = left early). "
        f"Their emotion is '{emotion}'. Say a fitting goodbye: warmly appreciate "
        "overtime/hard work, acknowledge a full day, and for an early leave be "
        "understanding and caring (not scolding). One short line."
    )
    ai = _ai(prompt)
    if ai:
        return ai
    return _template_checkout(name, worked_hours, status)


def _template_checkout(name: str, worked_hours: float, status: str) -> str:
    if status == "overtime":
        return random.choice([
            f"Wow {name}, {worked_hours:.1f} hours today — that's real dedication. Thank you, now go rest!",
            f"{name}, you went above and beyond today. Truly appreciated. Head home and recharge.",
        ])
    if status == "early_leave":
        return random.choice([
            f"Heading out early, {name}? That's okay — take care of yourself and see you tomorrow.",
            f"Take care, {name}. Hope everything's alright. Rest up and come back strong.",
        ])
    return random.choice([
        f"Great work today, {name} — a solid {worked_hours:.1f} hours. Have a restful evening!",
        f"That's a wrap, {name}. Nicely done today. See you tomorrow!",
    ])


# ---------------------------------------------------------------------- #
# Group greeting
# ---------------------------------------------------------------------- #
def greet_group(
    people: list[tuple[str, str]], are_friends: bool = False
) -> str:
    """people = [(name, emotion), ...]."""
    names = [n for n, _ in people]
    sad = [n for n, e in people if sentiment(e) == "negative"]
    prompt = (
        f"A group just arrived together: {', '.join(f'{n} ({e})' for n, e in people)}. "
        + ("They're regulars who come as a group — treat them like a friend group. "
           if are_friends else "")
        + (f"{', '.join(sad)} seem(s) down — rally the others to cheer them up warmly. "
           if sad else "Greet them all together with good energy. ")
        + "One short spoken line."
    )
    ai = _ai(prompt, max_tokens=150)
    if ai:
        return ai
    return _template_group(names, sad, are_friends)


def _template_group(names: list[str], sad: list[str], are_friends: bool) -> str:
    who = _join_names(names)
    opener = "The squad's here" if are_friends else "Welcome in"
    if sad:
        sad_who = _join_names(sad)
        others = _join_names([n for n in names if n not in sad])
        return (
            f"{opener}, {who}! {sad_who}, looks like a tough day — "
            f"{others}, let's make sure they smile today. You've all got each other."
        )
    return f"{opener}, {who}! Great to see you all together — have an amazing day, team!"


def greet_friends_arrival(names: list[str]) -> str:
    return _template_group(names, [], are_friends=True)


def _join_names(names: list[str]) -> str:
    if not names:
        return ""
    if len(names) == 1:
        return names[0]
    if len(names) == 2:
        return f"{names[0]} and {names[1]}"
    return f"{', '.join(names[:-1])}, and {names[-1]}"
