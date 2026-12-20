from __future__ import annotations

from dataclasses import dataclass
import os
from pathlib import Path


def _get_base_dir() -> Path:
    return Path(__file__).resolve().parents[3]


def _parse_positive_int(raw: str | None, default: int, minimum: int = 1) -> int:
    if raw is None:
        return default
    try:
        val = int(raw)
        return max(minimum, val)
    except ValueError:
        return default


def resolve_sqlite_path(database_url: str, base_dir: Path) -> Path | None:
    """Resolve a sqlite:/// URL to a filesystem Path, or None for non-sqlite URLs."""
    if not database_url.startswith("sqlite:///"):
        return None
    raw_path = database_url[len("sqlite:///"):]
    if raw_path == ":memory:":
        return Path(":memory:")
    p = Path(raw_path)
    if not p.is_absolute():
        p = (base_dir / p).resolve()
    return p


@dataclass(frozen=True)
class V2Settings:
    """Centralized configuration for ObesitySense AI V2.0."""

    app_env: str
    debug: bool
    base_dir: Path
    v2_models_dir: Path
    database_url: str
    obesitysense_db_path: Path | None
    history_retention_days: int
    history_max_records: int
    cors_origins: tuple[str, ...]

    @classmethod
    def from_env(cls) -> "V2Settings":
        base_dir = _get_base_dir()
        models_dir_env = os.getenv("V2_MODELS_DIR")
        v2_models_dir = (
            Path(models_dir_env)
            if models_dir_env
            else base_dir / "models" / "v2"
        )
        cors_raw = os.getenv("CORS_ORIGINS", "*").strip()
        cors_origins = tuple(
            origin.strip() for origin in cors_raw.split(",") if origin.strip()
        ) or ("*",)
        db_path_env = (os.getenv("OBESITYSENSE_DB_PATH") or "").strip()
        obesitysense_db_path = Path(db_path_env) if db_path_env else None
        return cls(
            app_env=os.getenv("APP_ENV", "development"),
            debug=os.getenv("DEBUG", "false").lower() in ("1", "true", "yes"),
            base_dir=base_dir,
            v2_models_dir=v2_models_dir,
            database_url=os.getenv("DATABASE_URL", "sqlite:///./data/v2_history.db"),
            obesitysense_db_path=obesitysense_db_path,
            history_retention_days=_parse_positive_int(
                os.getenv("HISTORY_RETENTION_DAYS"), default=30, minimum=1
            ),
            history_max_records=_parse_positive_int(
                os.getenv("HISTORY_MAX_RECORDS"), default=100, minimum=1
            ),
            cors_origins=cors_origins,
        )


settings = V2Settings.from_env()
