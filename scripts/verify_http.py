import json
import os
import subprocess
import sys
import time
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PYTHON_EXE = os.path.join(BASE_DIR, ".venv", "Scripts", "python.exe")

proc = subprocess.Popen(
    [PYTHON_EXE, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
    cwd=BASE_DIR,
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
)

try:
    ready = False
    for _ in range(25):
        if proc.poll() is not None:
            raise RuntimeError(f"Server exited early:\n{proc.stdout.read()}")
        try:
            with urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=1) as resp:
                if resp.status == 200:
                    ready = True
                    print("HEALTH:", resp.read().decode())
                    break
        except Exception:
            time.sleep(0.8)

    if not ready:
        raise TimeoutError("Server did not become ready within 20s")

    for url in [
        "http://127.0.0.1:8000/api/metadata",
        "http://127.0.0.1:8000/",
        "http://127.0.0.1:8000/static/styles.css",
        "http://127.0.0.1:8000/static/app.js",
    ]:
        with urllib.request.urlopen(url, timeout=3) as resp:
            body = resp.read()
            assert resp.status == 200
            print(f"GET {url} -> {resp.status} ({len(body)} bytes)")

    payload = json.dumps({
        "Gender": "Male",
        "Age": 29,
        "Height": 1.75,
        "Weight": 110,
        "family_history_with_overweight": "yes",
        "FAVC": "yes",
        "FCVC": 1.5,
        "NCP": 3,
        "CAEC": "Frequently",
        "SMOKE": "no",
        "CH2O": 1.5,
        "SCC": "no",
        "FAF": 0.2,
        "TUE": 1.8,
        "CALC": "Sometimes",
        "MTRANS": "Automobile",
    }).encode("utf-8")

    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/predict",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        res_data = json.loads(resp.read().decode())
        assert resp.status == 200
        assert len(res_data["probabilities"]) == 7
        print(
            "POST /api/predict ->",
            res_data["predicted_class"],
            "| binary:", res_data["binary_classification"],
            "| BMI:", res_data["bmi"],
            "| confidence:", res_data["confidence"],
        )

    print("\nALL HTTP END-TO-END CHECKS PASSED!")
finally:
    proc.terminate()
    proc.wait(timeout=5)
