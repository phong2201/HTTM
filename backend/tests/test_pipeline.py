"""Kiểm thử pipeline ML (data_scientist/hm_pipeline/hub_pipeline.py): metric, chia theo thời gian, chống rò rỉ.

Dữ liệu ở đây là bảng nhỏ dựng tay để kiểm tra logic — không phải dữ liệu của hệ thống.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "data_scientist" / "hm_pipeline"))
import hub_pipeline as hp  # noqa: E402

D = pd.Timestamp


# ---------------------------------------------------------------- metric

def test_apk_dung_dinh_nghia_kaggle():
    # trúng ở vị trí 1 và 3, khách mua 2 món → (1/1 + 2/3) / 2
    assert hp.apk({1, 3}, [1, 2, 3]) == pytest.approx((1 + 2 / 3) / 2)
    assert hp.apk({9}, [1, 2, 3]) == 0
    assert hp.apk(set(), [1, 2]) == 0


def test_apk_chi_tinh_12_vi_tri_dau():
    assert hp.apk({13}, list(range(1, 14))) == 0


def test_ndcg_hoan_hao_bang_1():
    assert hp.ndcg({1, 2}, [1, 2, 3]) == pytest.approx(1.0)
    assert hp.ndcg({2}, [1, 2]) == pytest.approx(1 / np.log2(3))


def test_evaluate_trung_binh_theo_khach():
    m = hp.evaluate({"a": [1], "b": [5]}, {"a": {1}, "b": {6}})
    assert m["map12"] == pytest.approx(0.5)
    assert m["recall12"] == pytest.approx(0.5)
    assert m["precision12"] == pytest.approx(0.5 / 12)


# ---------------------------------------------------------------- chia dữ liệu & rò rỉ

@pytest.fixture
def tx():
    rows = [
        (D("2020-09-01"), 1, 100, 0.02), (D("2020-09-05"), 1, 101, 0.03),   # lịch sử của khách 1
        (D("2020-09-10"), 1, 102, 0.04),                                      # tuần nhãn
        (D("2020-09-12"), 2, 100, 0.02),                                      # tuần nhãn, khách 2 cold start
        (D("2020-09-20"), 1, 103, 0.05),                                      # SAU tuần nhãn (tương lai)
    ]
    df = pd.DataFrame(rows, columns=["t_dat", "customer", "article_id", "price"])
    df["sales_channel_id"] = np.int8(2)
    df["online"] = np.int8(1)
    df["article_id"] = df["article_id"].astype(np.int32)
    return df


def test_history_chi_lay_truoc_cutoff(tx):
    hist = hp.history_for(tx, D("2020-09-08"), weeks=4)
    assert hist["t_dat"].max() < D("2020-09-08")
    assert set(hist["article_id"]) == {100, 101}


def test_nhan_chi_lay_dung_tuan(tx):
    labels = hp.labels_for(tx, D("2020-09-08"))
    assert set(map(tuple, labels[["customer", "article_id"]].to_numpy())) == {(1, 102), (2, 100)}


@pytest.fixture
def articles():
    return pd.DataFrame({
        "article_id": np.array([100, 101, 102, 103], dtype=np.int32),
        "product_code": [100, 100, 102, 103],
        "product_group_name": ["A", "A", "B", "B"],
        **{c: [1, 1, 2, 2] for c in hp.ARTICLE_STATIC},
    }).assign(pg_code=lambda d: d["product_group_name"].astype("category").cat.codes.astype(np.int16))


@pytest.fixture
def customers():
    return pd.DataFrame({"customer": np.array([1, 2], dtype=np.int64), "age": [30.0, np.nan], "customer_id": ["c1", "c2"]})


def test_feature_khong_doi_khi_them_du_lieu_tuong_lai(tx, articles, customers):
    """Chống rò rỉ: thêm giao dịch sau cutoff không được làm đổi bất kỳ feature nào."""
    cfg = dict(hp.DEFAULT_CONFIG, candidates_per_customer=12)
    cutoff = D("2020-09-08")

    def feats(data):
        hist = hp.history_for(data, cutoff, cfg["weeks"])
        cand = hp.gen_candidates(hist, np.array([1, 2]), articles, customers, cfg)
        return hp.build_features(cand, hist, articles, customers, cutoff, cfg).sort_values(["customer", "article_id"]).reset_index(drop=True)

    base = feats(tx)
    future = pd.concat([tx, tx.assign(t_dat=D("2020-09-15"), article_id=np.int32(103))], ignore_index=True)
    pd.testing.assert_frame_equal(base[hp.FEATURES], feats(future)[hp.FEATURES])


def test_khach_cold_start_van_co_ung_vien(tx, articles, customers):
    cfg = dict(hp.DEFAULT_CONFIG, candidates_per_customer=12)
    hist = hp.history_for(tx, D("2020-09-08"), cfg["weeks"])
    cand = hp.gen_candidates(hist, np.array([2]), articles, customers, cfg)
    assert len(cand) > 0 and (cand["src_repurchase"] == 0).all()


def test_lay_mau_khach_co_dinh_giua_cac_lan_chay():
    ids = np.arange(1, 100_000, dtype=np.int64)
    cfg = dict(hp.DEFAULT_CONFIG, subset="sample", customer_frac=0.1)
    a, b = hp.sample_customers(ids, cfg), hp.sample_customers(ids, cfg)
    assert (a == b).all() and 0.08 < a.mean() < 0.12


def test_don_tren_web_giu_khoang_cach_thoi_gian(tmp_path):
    f = tmp_path / "app_events.csv"
    f.write_text("customer_id,article_id,event,ts,age_days,quantity,price\n"
                 f"{'0' * 48}{'1' * 16},0000000100,purchase,,0,1,0.02\n"
                 f"{'0' * 48}{'1' * 16},0000000101,purchase,,10,2,0.03\n"
                 f"{'0' * 48}{'1' * 16},,link,,,0,0\n", encoding="utf-8")
    end = D("2020-09-23")
    app = hp.load_app_purchases(f, end)
    assert len(app) == 3                                            # quantity 2 → 2 dòng
    assert set(app["t_dat"]) == {end - pd.Timedelta(days=1), end - pd.Timedelta(days=11)}
    assert len(hp.load_linked_customers(f)) == 1


# ---------------------------------------------------------------- đồng bộ lịch sử lên GitHub

def test_github_sync_bo_qua_khi_khong_co_token(monkeypatch):
    import services.hm_pipeline_service as svc

    monkeypatch.setattr(svc.settings, "GITHUB_TOKEN", "")
    monkeypatch.delenv("GITHUB_TOKEN", raising=False)
    called = False

    def _fail_urlopen(*args, **kwargs):
        nonlocal called
        called = True
        raise AssertionError("Không được gọi HTTP khi chưa cấu hình GITHUB_TOKEN")

    monkeypatch.setattr(svc.urllib.request, "urlopen", _fail_urlopen)
    assert svc.pipeline._sync_run_to_github("run_khong_token") is False
    assert called is False


def test_github_sync_tao_commit_mot_lan_voi_skip_ci(monkeypatch, tmp_path):
    import json
    import services.hm_pipeline_service as svc

    runs_dir = tmp_path / "runs"
    run_id = "run_20261130_999999"
    run_dir = runs_dir / run_id
    run_dir.mkdir(parents=True)
    history_file = runs_dir / "runs.json"
    state_file = runs_dir / "state.json"

    history_file.write_text('[{"run_id": "run_20261130_999999"}]', encoding="utf-8")
    state_file.write_text('{"active_run_id": "run_20261130_999999"}', encoding="utf-8")
    (run_dir / "summary.json").write_text('{"run_id": "run_20261130_999999"}', encoding="utf-8")
    (run_dir / "recommendations.csv").write_text("customer_id,article_id\nc1,100\n", encoding="utf-8")

    monkeypatch.setattr(svc, "RUNS_DIR", runs_dir)
    monkeypatch.setattr(svc, "HISTORY_FILE", history_file)
    monkeypatch.setattr(svc, "STATE_FILE", state_file)
    monkeypatch.setattr(svc.settings, "GITHUB_TOKEN", "ghp_test_token")
    monkeypatch.setattr(svc.settings, "GITHUB_REPO", "phong2201/HTTM")
    monkeypatch.setattr(svc.settings, "GITHUB_BRANCH", "main")

    calls = []

    class _FakeResp:
        def __init__(self, body: dict):
            self._raw = json.dumps(body).encode("utf-8")

        def read(self):
            return self._raw

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def _fake_urlopen(req, timeout=20):
        payload = json.loads(req.data.decode("utf-8")) if req.data else None
        calls.append((req.get_method(), req.full_url, payload))
        if req.full_url.endswith("/git/ref/heads/main"):
            return _FakeResp({"object": {"sha": "sha_head_1"}})
        if req.full_url.endswith("/git/commits/sha_head_1"):
            return _FakeResp({"tree": {"sha": "sha_tree_base"}})
        if req.full_url.endswith("/git/trees"):
            return _FakeResp({"sha": "sha_tree_new"})
        if req.full_url.endswith("/git/commits"):
            return _FakeResp({"sha": "sha_commit_new"})
        if req.full_url.endswith("/git/refs/heads/main"):
            return _FakeResp({"ref": "refs/heads/main"})
        raise AssertionError(f"Endpoint bất ngờ: {req.full_url}")

    monkeypatch.setattr(svc.urllib.request, "urlopen", _fake_urlopen)

    assert svc.pipeline._sync_run_to_github(run_id) is True
    assert [m for m, _, _ in calls] == ["GET", "GET", "POST", "POST", "PATCH"]

    tree_paths = {item["path"] for item in calls[2][2]["tree"]}
    assert tree_paths == {
        "data_scientist/runs/runs.json",
        f"data_scientist/runs/{run_id}/summary.json",
    }
    assert "[skip ci]" in calls[3][2]["message"]
    assert "[skip render]" in calls[3][2]["message"]
    assert run_id in calls[3][2]["message"]
    assert calls[4][2]["sha"] == "sha_commit_new"


def test_scheduler_khong_chay_lap_neu_runs_json_da_co_hom_nay(monkeypatch, tmp_path):
    from datetime import datetime
    import services.hm_pipeline_service as svc

    history_file = tmp_path / "runs.json"
    history_file.write_text('[{"run_id": "run_20261130_200141", "created_at": "2026-11-30T13:22:03+00:00"}]', encoding="utf-8")
    monkeypatch.setattr(svc, "HISTORY_FILE", history_file)

    triggered = []
    monkeypatch.setattr(svc.pipeline, "trigger", lambda source="schedule": triggered.append(source))
    monkeypatch.setattr(svc.pipeline, "is_running", lambda: False)
    monkeypatch.setitem(svc.pipeline.state, "last_scheduled_date", None)
    monkeypatch.setitem(svc.pipeline.state["config"], "schedule_enabled", True)
    monkeypatch.setitem(svc.pipeline.state["config"], "schedule_time", "02:00")

    svc.pipeline._scheduler_tick(now=datetime(2026, 11, 30, 20, 25, 0))
    assert triggered == []
    assert svc.pipeline.state["last_scheduled_date"] == "2026-11-30"


def test_eda_reports_fallback_ve_run_co_bieu_do(monkeypatch, tmp_path):
    import json
    import services.hm_pipeline_service as svc

    runs_dir = tmp_path / "runs"
    old_charts = runs_dir / "run_20261117_040154" / "reports" / "original"
    old_charts.mkdir(parents=True)
    (old_charts / "01_daily.png").write_bytes(b"\x89PNG\r\n")
    (runs_dir / "run_20261130_202403").mkdir(parents=True)
    history_file = runs_dir / "runs.json"
    history_file.write_text(json.dumps([
        {"run_id": "run_20261117_040154", "created_at": "2026-11-17T04:01:54+00:00"},
        {"run_id": "run_20261130_202403", "created_at": "2026-11-30T13:24:03+00:00"},
    ]), encoding="utf-8")

    monkeypatch.setattr(svc, "RUNS_DIR", runs_dir)
    monkeypatch.setattr(svc, "HISTORY_FILE", history_file)
    monkeypatch.setitem(svc.pipeline.state, "active_run_id", None)
    monkeypatch.setitem(svc.pipeline.state, "pending_run_id", None)

    res = svc.pipeline.eda_reports()
    assert res["run_id"] == "run_20261117_040154"
    assert len(res["original"]) == 1
    assert res["original"][0]["file"] == "01_daily.png"



