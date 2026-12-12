import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from pydantic import ValidationError
from app.main import health_check, get_metadata, predict
from app.schemas import PredictionRequest

print("1. Testing health_check()...")
health = health_check()
assert health["status"] == "ok", f"Unexpected health: {health}"
assert health["model_loaded"] is True
assert health["feature_count"] == 16
print("   -> OK:", health)

print("2. Testing get_metadata()...")
meta = get_metadata()
assert meta["accuracy_percent"] == 94.09
assert meta["dataset"]["total_records"] == 2111
print("   -> OK: accuracy =", meta["accuracy_percent"], "records =", meta["dataset"]["total_records"])

print("3. Testing predict() with sample profiles...")
samples = [
    {
        "Gender": "Female",
        "Age": 23,
        "Height": 1.66,
        "Weight": 59,
        "family_history_with_overweight": "no",
        "FAVC": "no",
        "FCVC": 3.0,
        "NCP": 3.0,
        "CAEC": "Sometimes",
        "SMOKE": "no",
        "CH2O": 2.5,
        "SCC": "yes",
        "FAF": 2.5,
        "TUE": 0.5,
        "CALC": "no",
        "MTRANS": "Walking",
    },
    {
        "Gender": "Male",
        "Age": 29,
        "Height": 1.75,
        "Weight": 110,
        "family_history_with_overweight": "yes",
        "FAVC": "yes",
        "FCVC": 1.5,
        "NCP": 3.0,
        "CAEC": "Frequently",
        "SMOKE": "no",
        "CH2O": 1.5,
        "SCC": "no",
        "FAF": 0.2,
        "TUE": 1.8,
        "CALC": "Sometimes",
        "MTRANS": "Automobile",
    },
]

for idx, s in enumerate(samples, 1):
    req = PredictionRequest(**s)
    res = predict(req)
    prob_sum = sum(p.probability for p in res.probabilities)
    assert len(res.probabilities) == 7
    assert 0.98 <= prob_sum <= 1.02, f"Probabilities sum {prob_sum}"
    print(f"   Sample {idx}: predicted={res.predicted_class}, binary={res.binary_classification}, BMI={res.bmi}, prob_sum={prob_sum:.4f}")

print("4. Testing validation rejection on invalid input...")
try:
    PredictionRequest(**{**samples[0], "CAEC": "InvalidValue"})
    raise AssertionError("Should have raised ValidationError")
except ValidationError:
    print("   -> OK: invalid category rejected cleanly.")

print("\nALL BACKEND VERIFICATION CHECKS PASSED!")
