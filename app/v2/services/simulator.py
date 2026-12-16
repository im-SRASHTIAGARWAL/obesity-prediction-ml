from __future__ import annotations

from app.v2.core.model_registry import V2ModelRegistry
from app.v2.schemas import (
    V2ChangedField,
    V2FeaturesInput,
    V2ModelSimulationDiff,
    V2PredictRequest,
    V2SimulateRequest,
    V2SimulateResponse,
)
from app.v2.services.explainability import FEATURE_LABELS
from app.v2.services.inference import run_v2_predict


def run_what_if_simulation(reg: V2ModelRegistry, req: V2SimulateRequest) -> V2SimulateResponse:
    base_dict = req.baseline.model_dump()

    # Reject unknown override keys explicitly rather than ignoring them silently
    unknown_keys = set(req.modified_fields.keys()) - set(base_dict.keys())
    if unknown_keys:
        raise ValueError(f"Unsupported modified_fields keys: {sorted(unknown_keys)}")

    merged_dict = {**base_dict, **req.modified_fields}
    # Revalidate all modified values through strict Pydantic V2FeaturesInput
    validated_modified = V2FeaturesInput(**merged_dict)
    mod_dict = validated_modified.model_dump()

    changed_fields: list[V2ChangedField] = []
    for field in req.modified_fields:
        if base_dict[field] != mod_dict[field]:
            changed_fields.append(
                V2ChangedField(
                    field=field,
                    label=FEATURE_LABELS.get(field, field),
                    original_value=base_dict[field],
                    modified_value=mod_dict[field],
                )
            )

    base_res = run_v2_predict(
        reg, V2PredictRequest(model_mode=req.model_mode, features=req.baseline)
    )
    sim_res = run_v2_predict(
        reg, V2PredictRequest(model_mode=req.model_mode, features=validated_modified)
    )

    model_diffs: list[V2ModelSimulationDiff] = []
    for bp, sp in zip(base_res.predictions, sim_res.predictions):
        if bp.status != "ok" or sp.status != "ok":
            model_diffs.append(
                V2ModelSimulationDiff(
                    model_id=bp.model_id,
                    display_name=bp.display_name,
                    status=sp.status if sp.status != "ok" else bp.status,
                    error=sp.error or bp.error,
                )
            )
            continue

        b_scores = {c.category: c.score for c in bp.class_scores}
        s_scores = {c.category: c.score for c in sp.class_scores}
        deltas = {
            cat: round(s_scores.get(cat, 0.0) - b_scores.get(cat, 0.0), 4)
            for cat in b_scores
        }
        model_diffs.append(
            V2ModelSimulationDiff(
                model_id=bp.model_id,
                display_name=bp.display_name,
                status="ok",
                baseline_class=bp.predicted_class,
                simulated_class=sp.predicted_class,
                class_changed=(bp.predicted_class != sp.predicted_class),
                baseline_top_score=bp.top_class_score,
                simulated_top_score=sp.top_class_score,
                class_score_deltas=deltas,
            )
        )

    return V2SimulateResponse(
        model_mode=req.model_mode,
        changed_fields=changed_fields,
        baseline_bmi=base_res.bmi,
        simulated_bmi=sim_res.bmi,
        baseline_predictions=base_res.predictions,
        simulated_predictions=sim_res.predictions,
        model_diffs=model_diffs,
        simulation_disclaimer=(
            "Model Sensitivity Simulation Only: Changing inputs shows how the ML model's "
            "statistical output responds. It does NOT claim causal real-world health outcomes "
            "and is NOT medical, dietary, or exercise advice."
        ),
    )
