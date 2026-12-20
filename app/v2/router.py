from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from app.v2.core.config import settings
from app.v2.core.exceptions import ModelNotAvailableError
from app.v2.core.model_registry import registry
from app.v2.schemas import (
    V2ExplainRequest,
    V2ExplainResponse,
    V2HealthResponse,
    V2HistoryClearResponse,
    V2HistoryDeleteResponse,
    V2HistoryListResponse,
    V2HistoryRecord,
    V2HistorySaveRequest,
    V2ModelInfo,
    V2ModelsResponse,
    V2PredictRequest,
    V2PredictResponse,
    V2SimulateRequest,
    V2SimulateResponse,
)
from app.v2.services.explainability import (
    ExplainabilityError,
    explain_local_prediction,
    get_global_shap_report,
)
from app.v2.services.history import (
    ConsentRequiredError,
    HistoryStorageError,
    RecordNotFoundError,
    history_store,
)
from app.v2.services.inference import run_v2_predict
from app.v2.services.simulator import run_what_if_simulation

v2_router = APIRouter(prefix="/api/v2", tags=["ObesitySense V2.0"])


@v2_router.get("/health", response_model=V2HealthResponse)
def v2_health():
    avail = registry.availability_summary()
    loaded_count = sum(1 for v in avail.values() if v)
    if loaded_count == len(avail) and loaded_count > 0:
        status = "ok"
    elif loaded_count > 0:
        status = "degraded"
    else:
        status = "unavailable"

    return V2HealthResponse(
        status=status,
        app_env=settings.app_env,
        models_available=avail,
        metadata_loaded=bool(registry.experiment_metadata),
        metadata_error=registry.metadata_error,
        database_available=history_store.is_healthy(),
    )


@v2_router.get("/ready", response_model=V2HealthResponse)
def v2_ready():
    avail = registry.availability_summary()
    all_models_ok = bool(avail) and all(avail.values())
    db_ok = history_store.is_healthy()
    loaded_count = sum(1 for v in avail.values() if v)
    if all_models_ok and db_ok:
        status = "ok"
    elif loaded_count > 0 or db_ok:
        status = "degraded"
    else:
        status = "unavailable"

    payload = V2HealthResponse(
        status=status,
        app_env=settings.app_env,
        models_available=avail,
        metadata_loaded=bool(registry.experiment_metadata),
        metadata_error=registry.metadata_error,
        database_available=db_ok,
    )
    if not (all_models_ok and db_ok):
        return JSONResponse(status_code=503, content=payload.model_dump())
    return payload


@v2_router.get("/models", response_model=V2ModelsResponse)
def v2_models():
    items: list[V2ModelInfo] = []
    for model_id, entry in registry.models.items():
        holdout = dict(entry.metadata.get("holdout", {}))
        concise_holdout = {
            k: holdout[k]
            for k in (
                "accuracy_percent",
                "macro_f1",
                "raw_log_loss",
                "raw_brier_score",
                "calibrated_sigmoid_log_loss",
                "calibrated_sigmoid_brier_score",
            )
            if k in holdout
        }
        items.append(
            V2ModelInfo(
                model_id=model_id,
                display_name=entry.spec.display_name,
                filename=entry.spec.filename,
                available=entry.available,
                error=entry.error,
                feature_count=len(entry.spec.feature_order),
                feature_order=list(entry.spec.feature_order),
                expected_classes=list(entry.spec.expected_classes),
                selected_model=entry.metadata.get("selected_model"),
                holdout_metrics=concise_holdout,
            )
        )

    return V2ModelsResponse(
        models_dir_name=registry.models_dir.name,
        dataset_info=registry.experiment_metadata.get("dataset", {}),
        metadata_error=registry.metadata_error,
        models=items,
    )


@v2_router.post("/predict", response_model=V2PredictResponse)
def v2_predict(req: V2PredictRequest):
    if req.save_to_history and not req.consent_accepted:
        raise HTTPException(
            status_code=400,
            detail="Explicit user consent (consent_accepted=true) is required when save_to_history is true.",
        )

    try:
        response = run_v2_predict(registry, req)
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=500, detail="Internal prediction error.")

    if req.model_mode != "compare_all":
        single = response.predictions[0]
        if single.status == "unavailable":
            raise HTTPException(status_code=503, detail=single.error or "Requested model unavailable.")
        if single.status == "error":
            raise HTTPException(status_code=500, detail=single.error or "Model inference error.")
    else:
        if all(p.status != "ok" for p in response.predictions):
            raise HTTPException(status_code=503, detail="All V2.0 models are currently unavailable.")

    if req.save_to_history and req.consent_accepted:
        primary = next((p for p in response.predictions if p.status == "ok"), None)
        if primary is not None:
            try:
                saved = history_store.save_record(
                    consent_accepted=True,
                    model_mode=req.model_mode,
                    predicted_class=primary.predicted_class or "Unknown",
                    predicted_label=primary.predicted_label or "Unknown",
                    binary_grouping=primary.binary_grouping or "Not Obese",
                    top_class_score=primary.top_class_score,
                    bmi=response.bmi,
                    predictions=[
                        {
                            "model_id": p.model_id,
                            "display_name": p.display_name,
                            "predicted_class": p.predicted_class,
                            "predicted_label": p.predicted_label,
                            "binary_grouping": p.binary_grouping,
                            "top_class_score": p.top_class_score,
                        }
                        for p in response.predictions
                        if p.status == "ok"
                    ],
                )
                response.saved_record_id = saved["id"]
            except HistoryStorageError:
                raise HTTPException(
                    status_code=503,
                    detail="Prediction succeeded, but history storage is temporarily unavailable.",
                )

    return response


@v2_router.get("/explain/global")
def v2_explain_global():
    try:
        return get_global_shap_report(registry.models_dir)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Global SHAP artifact not found.")
    except ExplainabilityError:
        raise HTTPException(status_code=500, detail="Global SHAP artifact is invalid.")


@v2_router.post("/explain", response_model=V2ExplainResponse)
def v2_explain(req: V2ExplainRequest):
    try:
        return explain_local_prediction(registry, req)
    except ModelNotAvailableError:
        raise HTTPException(status_code=503, detail=f"Model '{req.model_id}' is currently unavailable.")
    except ExplainabilityError:
        raise HTTPException(status_code=500, detail="SHAP explanation validation failed.")
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=500, detail="Unable to compute explanation.")


@v2_router.post("/simulate", response_model=V2SimulateResponse)
def v2_simulate(req: V2SimulateRequest):
    try:
        res = run_what_if_simulation(registry, req)
    except (ValueError, ValidationError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid simulation modification: {exc}")
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=500, detail="Internal simulation error.")

    if req.model_mode != "compare_all":
        if res.model_diffs[0].status == "unavailable":
            raise HTTPException(status_code=503, detail=res.model_diffs[0].error or "Model unavailable.")
    else:
        if all(d.status != "ok" for d in res.model_diffs):
            raise HTTPException(status_code=503, detail="All V2.0 models are currently unavailable.")

    return res


@v2_router.get("/history", response_model=V2HistoryListResponse)
def v2_history_list():
    try:
        records = history_store.list_records()
    except HistoryStorageError:
        raise HTTPException(
            status_code=503,
            detail="History storage is temporarily unavailable.",
        )
    return V2HistoryListResponse(
        total_count=len(records),
        retention_days=history_store.retention_days,
        privacy_note=(
            "Only anonymized prediction summaries saved with explicit opt-in consent are stored. "
            "No names, emails, IP addresses, or raw PII are collected."
        ),
        records=records,
    )


@v2_router.post("/history", response_model=V2HistoryRecord, status_code=201)
def v2_history_save(req: V2HistorySaveRequest):
    if req.consent_accepted is not True:
        raise HTTPException(
            status_code=400,
            detail="Explicit user consent (consent_accepted=true) is required before saving history.",
        )
    if req.save_to_history is not True:
        raise HTTPException(
            status_code=400,
            detail="save_to_history must be true to persist a history record.",
        )

    try:
        saved = history_store.save_record(
            consent_accepted=req.consent_accepted,
            model_mode=req.model_mode,
            predicted_class=req.predicted_class,
            predicted_label=req.predicted_label,
            binary_grouping=req.binary_grouping,
            top_class_score=req.top_class_score,
            bmi=req.bmi,
            explanation_summary=req.explanation_summary,
            predictions=[p.model_dump() for p in req.predictions],
        )
    except ConsentRequiredError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except HistoryStorageError:
        raise HTTPException(
            status_code=503,
            detail="History storage is temporarily unavailable.",
        )
    return saved


@v2_router.delete("/history/{record_id}", response_model=V2HistoryDeleteResponse)
def v2_history_delete(record_id: str):
    try:
        history_store.delete_record(record_id)
    except RecordNotFoundError:
        raise HTTPException(status_code=404, detail="History record not found.")
    except HistoryStorageError:
        raise HTTPException(
            status_code=503,
            detail="History storage is temporarily unavailable.",
        )
    return V2HistoryDeleteResponse(deleted=True, id=record_id)


@v2_router.delete("/history", response_model=V2HistoryClearResponse)
def v2_history_clear():
    try:
        deleted_count = history_store.clear_all()
    except HistoryStorageError:
        raise HTTPException(
            status_code=503,
            detail="History storage is temporarily unavailable.",
        )
    return V2HistoryClearResponse(deleted_count=deleted_count)
