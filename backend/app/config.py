"""Application configuration, loaded from environment / .env file."""
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent  # .../backend
DATA_DIR = BASE_DIR / "data"
FACES_DIR = DATA_DIR / "faces"
DATA_DIR.mkdir(parents=True, exist_ok=True)
FACES_DIR.mkdir(parents=True, exist_ok=True)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    # --- AI greeting ---
    anthropic_api_key: str | None = None
    greeting_model: str = "claude-sonnet-5"

    # --- Admin auth (simple shared secret for now) ---
    admin_password: str = "aura-admin"
    jwt_secret: str = "change-me-in-production"

    # --- Database ---
    database_url: str = f"sqlite:///{(DATA_DIR / 'aura.db').as_posix()}"

    # --- Face recognition ---
    # Cosine similarity threshold for a positive match (ArcFace, normalized embeddings).
    recognition_threshold: float = 0.35
    # InsightFace detection size; smaller = faster.
    det_size: int = 640

    # --- Attendance rules ---
    workday_hours: float = 8.0
    overtime_threshold_hours: float = 8.5
    # Minimum seconds between two attendance events for the same person (debounce).
    event_cooldown_seconds: int = 60

    # --- Friend groups ---
    # A set of people seen together on this many distinct days becomes a "friend group".
    friend_group_min_days: int = 3
    # Max seconds apart for two check-ins to count as "arriving together".
    together_window_seconds: int = 120

    @property
    def has_ai(self) -> bool:
        return bool(self.anthropic_api_key)


settings = Settings()
