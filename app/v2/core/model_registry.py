from __future__ import annotations

from dataclasses import dataclass, field
import json
from pathlib import Path
from typing import Any, Optional

import joblib

from app.v2.core.config import settings
from app.v2.core.exceptions import (
    MetadataValidationError,
    ModelLoadError,
    ModelNotAvailableError,
)
from app.v2.core.feature_definitions import V2_MODEL_SPECS, ModelSpec


@dataclass
class RegisteredModel:
    spec: ModelSpec
    path: Path
    available: bool = False
    estimator: Any = None
    error: Optional[str] = None
    metadata: dict[str, Any] = field(default_factory=dict)


class V2ModelRegistry:
    """Independent loader and validator for ObesitySense AI V2.0 models."""

    def __init__(self, models_dir: Optional[Path] = None) -> None:
        self.models_dir: Path = models_dir or settings.v2_models_dir
        self.models: dict[str, RegisteredModel] = {}
        self.experiment_metadata: dict[str, Any] = {}
        self.metadata_error: Optional[str] = None

    def load_all(self) -> None:
        self.models = {}
        self._load_metadata()
        tracks_meta = self.experiment_metadata.get("tracks", {})

        for model_id, spec in V2_MODEL_SPECS.items():
            model_path = self.models_dir / spec.filename
            track_meta = tracks_meta.get(spec.metrics_key, {})
            entry = RegisteredModel(spec=spec, path=model_path, metadata=track_meta)
            try:
                estimator = self._load_and_validate_model(model_path, spec)
                entry.estimator = estimator
                entry.available = True
            except Exception as exc:  # noqa: BLE001 — isolate per-model load failures
                entry.available = False
                entry.estimator = None
                entry.error = str(exc)
            self.models[model_id] = entry

    def _load_metadata(self) -> None:
        meta_path = self.models_dir / "experiment_metrics.json"
        self.experiment_metadata = {}
        self.metadata_error = None
        if not meta_path.exists():
            self.metadata_error = f"Metadata file not found: {meta_path.name}"
            return
        try:
            raw = json.loads(meta_path.read_text(encoding="utf-8"))
            if not isinstance(raw, dict) or "tracks" not in raw:
                raise MetadataValidationError("Metadata JSON missing required 'tracks' key.")
            self.experiment_metadata = raw
        except Exception as exc:  # noqa: BLE001
            self.metadata_error = f"Invalid metadata JSON: {exc}"

    @staticmethod
    def _load_and_validate_model(model_path: Path, spec: ModelSpec) -> Any:
        if not model_path.exists():
            raise ModelLoadError(f"Model file missing: {model_path.name}")
        try:
            estimator = joblib.load(model_path)
        except Exception as exc:
            raise ModelLoadError(f"Failed to deserialize {model_path.name}: {exc}") from exc

        if not hasattr(estimator, "predict") or not hasattr(estimator, "predict_proba"):
            raise ModelLoadError(f"{model_path.name} does not implement predict/predict_proba.")

        classes = tuple(str(c) for c in getattr(estimator, "classes_", ()))
        if classes != spec.expected_classes:
            raise ModelLoadError(
                f"Class ordering mismatch in {model_path.name}: expected {spec.expected_classes}, got {classes}"
            )

        feature_names = tuple(str(f) for f in getattr(estimator, "feature_names_in_", ()))
        if feature_names != spec.feature_order:
            raise ModelLoadError(
                f"Feature ordering mismatch in {model_path.name}: expected {spec.feature_order}, got {feature_names}"
            )

        return estimator

    def get_model(self, model_id: str) -> Any:
        entry = self.models.get(model_id)
        if entry is None or not entry.available or entry.estimator is None:
            reason = entry.error if entry else f"Unknown model id: {model_id}"
            raise ModelNotAvailableError(f"Model '{model_id}' is unavailable: {reason}")
        return entry.estimator

    def availability_summary(self) -> dict[str, bool]:
        return {mid: entry.available for mid, entry in self.models.items()}


registry = V2ModelRegistry()
registry.load_all()
