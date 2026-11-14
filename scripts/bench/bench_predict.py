"""Đo độ trễ GET /predict/{user_id}?k=12 trên BẢN SAO recommendation_system.db (in-process, FastAPI TestClient).

Không đụng DB thật và state.json thật. Chạy (trong env hub):
    python scripts/bench/bench_predict.py            # mặc định 100 vòng qua mọi người mua có gợi ý
    python scripts/bench/bench_predict.py --rounds 300

Phạm vi phép đo: gồm xác thực JWT, đọc gợi ý tính sẵn, tái xếp hạng theo phiên, ghi lượt hiển thị và
serialize JSON; KHÔNG gồm mạng, trình duyệt hay máy chủ uvicorn. Kết quả phụ thuộc máy và số người dùng.
"""
import argparse
import json
import os
import platform
import shutil
import statistics
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"

parser = argparse.ArgumentParser()
parser.add_argument("--rounds", type=int, default=100)
parser.add_argument("--k", type=int, default=12)
args = parser.parse_args()

tmp = Path(tempfile.mkdtemp(prefix="hub_bench_"))
shutil.copy(BACKEND / "recommendation_system.db", tmp / "bench.db")
os.environ["DATABASE_URL"] = f"sqlite:///{tmp / 'bench.db'}"
os.environ["HM_RUNS_DIR"] = str(tmp / "runs")      # không đọc / ghi state.json thật → không kích hoạt huấn luyện
sys.path.insert(0, str(BACKEND))
os.chdir(BACKEND)

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402
from core.security import create_access_token  # noqa: E402
from database import SessionLocal  # noqa: E402
from models.recommendation_model import UserRecommendation  # noqa: E402

db = SessionLocal()
users = [str(u) for (u,) in db.query(UserRecommendation.user_id).distinct()]
db.close()
if not users:
    sys.exit("Không có người mua nào có gợi ý trong DB")
headers = {u: {"Authorization": f"Bearer {create_access_token(data={'sub': u})}"} for u in users}

c = TestClient(main.app)          # không dùng `with` → không bật luồng lập lịch
for u in users:                   # khởi động
    c.get(f"/predict/{u}?k={args.k}", headers=headers[u])
lat, sizes = [], []
for _ in range(args.rounds):
    for u in users:
        t0 = time.perf_counter()
        r = c.get(f"/predict/{u}?k={args.k}", headers=headers[u])
        lat.append((time.perf_counter() - t0) * 1000)
        assert r.status_code == 200, r.text
        sizes.append(len(r.json()))
lat.sort()
q = lambda p: lat[min(len(lat) - 1, int(p * len(lat)))]  # noqa: E731
print(json.dumps({
    "users_with_recommendations": len(users), "requests": len(lat), "k": args.k,
    "items_per_response_mean": statistics.mean(sizes),
    "p50_ms": round(q(0.50), 2), "p95_ms": round(q(0.95), 2), "p99_ms": round(q(0.99), 2),
    "mean_ms": round(statistics.mean(lat), 2), "max_ms": round(lat[-1], 2),
    "setup": "FastAPI TestClient in-process (no network), SQLite copy of recommendation_system.db, single client",
    "python": platform.python_version(), "os": f"{platform.system()} {platform.release()}",
}, ensure_ascii=False, indent=1))
