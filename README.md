# Aura — Emotion-Aware Attendance

Aura is an attendance system that **recognizes faces, senses emotion, and greets
people by name** — with a spoken voice and on-screen message. Built for offices
and classrooms.

- 🎭 **Face recognition** (InsightFace / ArcFace) + **emotion detection** (FER+)
- 💬 **Emotion-aware greetings** — happy? Aura celebrates. Sad? Aura encourages.
- 👥 **Group greetings** — greets everyone at once, rallies the group to cheer up
  anyone who looks down, and recognizes **regular groups as friends**.
- ⏱️ **Check-in / check-out** with an 8-hour workday, **overtime appreciation**,
  and caring early-leave messages.
- 📊 **Premium dashboard** + **admin analytics** (present/active, overtime,
  participation leaderboard, friend groups, live greeting feed).

---

## Tech stack

| Layer | Tech |
|-------|------|
| Backend | Python 3.10, FastAPI, WebSockets, SQLAlchemy (SQLite) |
| Vision | InsightFace (buffalo_l ArcFace), FER+ ONNX emotion, OpenCV |
| AI greetings | Claude (optional) with high-quality templated fallback |
| Voice | Browser Web Speech API (text-to-speech) |
| Frontend | React + Vite + TypeScript + Tailwind |
