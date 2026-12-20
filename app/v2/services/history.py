from __future__ import annotations

from contextlib import closing
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sqlite3
from typing import Any
import uuid

from app.v2.core.config import resolve_sqlite_path, settings


class ConsentRequiredError(ValueError):
    """Raised when persistence is attempted without explicit user consent."""


class HistoryStorageError(RuntimeError):
    """Raised when the history database cannot be accessed or updated."""


class RecordNotFoundError(LookupError):
    """Raised when a requested history record ID does not exist."""


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS assessment_history (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    model_mode TEXT NOT NULL,
    predicted_class TEXT NOT NULL,
    predicted_label TEXT NOT NULL,
    binary_grouping TEXT NOT NULL,
    top_class_score REAL,
    bmi REAL NOT NULL,
    consent_accepted INTEGER NOT NULL CHECK (consent_accepted = 1),
    explanation_summary TEXT,
    predictions_json TEXT NOT NULL
);
"""

INDEX_SQL = """
CREATE INDEX IF NOT EXISTS idx_assessment_history_created_at
ON assessment_history (created_at DESC);
"""


class HistoryStore:
    """Modular SQLite repository for consent-based anonymized assessment history."""

    def __init__(
        self,
        db_path: Path | None = None,
        retention_days: int | None = None,
        max_records: int | None = None,
    ) -> None:
        self.db_path = (
            db_path
            if db_path is not None
            else (
                settings.obesitysense_db_path
                if settings.obesitysense_db_path is not None
                else resolve_sqlite_path(settings.database_url, settings.base_dir)
            )
        )
        self.retention_days = (
            retention_days
            if retention_days is not None
            else settings.history_retention_days
        )
        self.max_records = (
            max_records if max_records is not None else settings.history_max_records
        )

    def _connect(self) -> sqlite3.Connection:
        if self.db_path is None:
            raise HistoryStorageError("History storage is temporarily unavailable.")
        try:
            if str(self.db_path) != ":memory:":
                self.db_path.parent.mkdir(parents=True, exist_ok=True)
            conn = sqlite3.connect(str(self.db_path), timeout=5.0)
            conn.row_factory = sqlite3.Row
            return conn
        except (sqlite3.Error, OSError) as exc:
            raise HistoryStorageError("History storage is temporarily unavailable.") from exc

    def init_schema(self) -> None:
        try:
            with closing(self._connect()) as conn:
                with conn:
                    conn.execute(SCHEMA_SQL)
                    conn.execute(INDEX_SQL)
        except sqlite3.Error as exc:
            raise HistoryStorageError("History storage is temporarily unavailable.") from exc

    def is_healthy(self) -> bool:
        try:
            self.init_schema()
            with closing(self._connect()) as conn:
                conn.execute("SELECT 1").fetchone()
            return True
        except HistoryStorageError:
            return False

    def _prune_expired_and_excess(self, conn: sqlite3.Connection) -> None:
        cutoff = (
            datetime.now(timezone.utc) - timedelta(days=self.retention_days)
        ).isoformat()
        conn.execute(
            "DELETE FROM assessment_history WHERE created_at < ?",
            (cutoff,),
        )
        conn.execute(
            """
            DELETE FROM assessment_history
            WHERE id NOT IN (
                SELECT id FROM assessment_history
                ORDER BY created_at DESC
                LIMIT ?
            )
            """,
            (self.max_records,),
        )

    def save_record(
        self,
        *,
        consent_accepted: bool,
        model_mode: str,
        predicted_class: str,
        predicted_label: str,
        binary_grouping: str,
        top_class_score: float | None,
        bmi: float,
        predictions: list[dict[str, Any]],
        explanation_summary: str | None = None,
    ) -> dict[str, Any]:
        if consent_accepted is not True:
            raise ConsentRequiredError(
                "Explicit user consent (consent_accepted=true) is required before saving history."
            )

        record_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        clean_summary = (
            explanation_summary.strip()[:500]
            if isinstance(explanation_summary, str) and explanation_summary.strip()
            else None
        )
        predictions_json = json.dumps(predictions)

        try:
            self.init_schema()
            with closing(self._connect()) as conn:
                with conn:
                    conn.execute(
                        """
                        INSERT INTO assessment_history (
                            id, created_at, model_mode, predicted_class,
                            predicted_label, binary_grouping, top_class_score,
                            bmi, consent_accepted, explanation_summary, predictions_json
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
                        """,
                        (
                            record_id,
                            created_at,
                            model_mode,
                            predicted_class,
                            predicted_label,
                            binary_grouping,
                            top_class_score,
                            float(bmi),
                            clean_summary,
                            predictions_json,
                        ),
                    )
                    self._prune_expired_and_excess(conn)
        except HistoryStorageError:
            raise
        except sqlite3.Error as exc:
            raise HistoryStorageError("History storage is temporarily unavailable.") from exc

        return {
            "id": record_id,
            "created_at": created_at,
            "model_mode": model_mode,
            "predicted_class": predicted_class,
            "predicted_label": predicted_label,
            "binary_grouping": binary_grouping,
            "top_class_score": top_class_score,
            "bmi": float(bmi),
            "consent_accepted": True,
            "explanation_summary": clean_summary,
            "predictions": predictions,
        }

    def list_records(self) -> list[dict[str, Any]]:
        try:
            self.init_schema()
            with closing(self._connect()) as conn:
                with conn:
                    self._prune_expired_and_excess(conn)
                rows = conn.execute(
                    """
                    SELECT id, created_at, model_mode, predicted_class,
                           predicted_label, binary_grouping, top_class_score,
                           bmi, consent_accepted, explanation_summary, predictions_json
                    FROM assessment_history
                    ORDER BY created_at DESC
                    """
                ).fetchall()
        except HistoryStorageError:
            raise
        except sqlite3.Error as exc:
            raise HistoryStorageError("History storage is temporarily unavailable.") from exc

        records: list[dict[str, Any]] = []
        for row in rows:
            try:
                preds = json.loads(row["predictions_json"])
            except (TypeError, ValueError):
                preds = []
            records.append(
                {
                    "id": row["id"],
                    "created_at": row["created_at"],
                    "model_mode": row["model_mode"],
                    "predicted_class": row["predicted_class"],
                    "predicted_label": row["predicted_label"],
                    "binary_grouping": row["binary_grouping"],
                    "top_class_score": row["top_class_score"],
                    "bmi": row["bmi"],
                    "consent_accepted": bool(row["consent_accepted"]),
                    "explanation_summary": row["explanation_summary"],
                    "predictions": preds,
                }
            )
        return records

    def delete_record(self, record_id: str) -> None:
        try:
            self.init_schema()
            with closing(self._connect()) as conn:
                with conn:
                    cur = conn.execute(
                        "DELETE FROM assessment_history WHERE id = ?",
                        (record_id,),
                    )
                    if cur.rowcount == 0:
                        raise RecordNotFoundError(f"History record '{record_id}' not found.")
        except (RecordNotFoundError, HistoryStorageError):
            raise
        except sqlite3.Error as exc:
            raise HistoryStorageError("History storage is temporarily unavailable.") from exc

    def clear_all(self) -> int:
        try:
            self.init_schema()
            with closing(self._connect()) as conn:
                with conn:
                    cur = conn.execute("DELETE FROM assessment_history")
                    return int(cur.rowcount)
        except HistoryStorageError:
            raise
        except sqlite3.Error as exc:
            raise HistoryStorageError("History storage is temporarily unavailable.") from exc


history_store = HistoryStore()
