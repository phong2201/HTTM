"""Kiểm thử API: xác thực, phân quyền theo role, kiểm tra đầu vào, luồng mua hàng, gợi ý, doanh số."""


# ---------------------------------------------------------------- xác thực & phân quyền

def test_login_sai_mat_khau(client):
    r = client.post("/auth/login", data={"username": "kuroisme", "password": "sai"})
    assert r.status_code == 401


def test_dang_ky_thieu_truong_bi_tu_choi(client):
    assert client.post("/auth/register", json={"username": "x"}).status_code == 422


def test_dang_ky_trung_username(client, tokens):
    r = client.post("/auth/register", json={"username": "t_buyer", "email": "khac@test.local", "password": "123456"})
    assert r.status_code in (400, 409)


def test_khong_token_bi_chan(client):
    assert client.get("/users/me").status_code == 401
    assert client.get("/ai/training/status").status_code == 401


def test_buyer_khong_vao_duoc_admin_va_data_science(client, tokens):
    assert client.get("/dashboard/metrics", headers=tokens["buyer"]).status_code == 403
    assert client.get("/dashboard/sales", headers=tokens["buyer"]).status_code == 403
    assert client.get("/ai/training/status", headers=tokens["buyer"]).status_code == 403
    assert client.post("/ai/trigger-training", headers=tokens["buyer"]).status_code == 403


def test_data_scientist_vao_duoc_ai_nhung_khong_vao_admin(client, tokens, products):
    assert client.get("/ai/training/status", headers=tokens["ds"]).status_code == 200
    assert client.get("/dashboard/metrics", headers=tokens["ds"]).status_code == 403
    assert client.get("/cart", headers=tokens["ds"]).status_code == 403
    assert client.post("/wishlist", headers=tokens["ds"], json={"product_id": products["0108775015"]}).status_code == 403
    assert client.post("/orders", headers=tokens["ds"], json={"items": [{"product_id": products["0108775015"], "quantity": 1}]}).status_code == 403


# ---------------------------------------------------------------- sản phẩm & kiểm tra đầu vào

def test_danh_sach_chi_gom_san_pham_dang_ban(client, tokens, products):
    ids = {p["id"] for p in client.get("/products/?limit=100", headers=tokens["buyer"]).json()}
    assert products["0108775015"] in ids
    assert products["0111565001"] not in ids          # is_active = False


def test_id_san_pham_sai_dinh_dang(client, tokens):
    assert client.get("/products/khong-phai-uuid", headers=tokens["buyer"]).status_code == 422


def test_admin_tao_san_pham_thieu_gia(client, tokens):
    r = client.post("/products/", headers=tokens["admin"], json={"prod_name": "Thiếu giá"})
    assert r.status_code == 422


def test_buyer_khong_tao_duoc_san_pham(client, tokens):
    r = client.post("/products/", headers=tokens["buyer"], json={"prod_name": "x", "price": 1000})
    assert r.status_code == 403


def test_cau_hinh_pipeline_ngoai_mien_bi_tu_choi(client, tokens):
    assert client.put("/ai/training/config", headers=tokens["ds"], json={"top_n": 0}).status_code == 422
    assert client.put("/ai/training/config", headers=tokens["ds"], json={"runner": "colab"}).status_code == 422
    assert client.put("/ai/training/config", headers=tokens["ds"], json={"schedule_time": "25h"}).status_code == 422


# ---------------------------------------------------------------- đặt hàng

def test_don_hang_rong_bi_tu_choi(client, tokens):
    assert client.post("/orders", headers=tokens["buyer"], json={"items": []}).status_code == 422


def test_so_luong_khong_hop_le(client, tokens, products):
    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": products["0110065001"], "quantity": 0}]})
    assert r.status_code == 422


def test_khong_dat_duoc_san_pham_da_ngung_ban(client, tokens, products):
    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": products["0111565001"], "quantity": 1}]})
    assert r.status_code == 422


def test_dat_hang_tinh_tien_theo_gia_vnd(client, tokens, products):
    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": products["0110065001"], "quantity": 2}]})
    assert r.status_code == 201
    assert r.json()["total_amount"] == 900000
    assert any(o["id"] == r.json()["id"] for o in client.get("/orders/me", headers=tokens["buyer"]).json())


# ---------------------------------------------------------------- gợi ý theo hành vi

def test_goi_y_theo_hanh_vi_va_loai_mon_da_mua(client, tokens, products):
    me = client.get("/users/me", headers=tokens["buyer"]).json()["id"]
    # Chưa có run model → chỉ có gợi ý từ hành vi: xem màu 015 → gợi ý màu 044 cùng product_code
    client.get(f"/products/{products['0108775015']}", headers=tokens["buyer"])
    recs = client.get(f"/predict/{me}?k=5", headers=tokens["buyer"]).json()
    ids = [r["product_id"] for r in recs]
    assert products["0108775044"] in ids
    assert products["0108775015"] not in ids          # món vừa xem không gợi ý lại chính nó
    assert products["0110065001"] not in ids          # món đã mua (test trên) bị loại
    assert [r["rank"] for r in recs] == list(range(1, len(recs) + 1))


# ---------------------------------------------------------------- doanh số

def test_doanh_so_khong_tinh_don_huy(client, tokens, products):
    before = client.get("/dashboard/sales", headers=tokens["admin"]).json()["today"]
    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": products["0108775044"], "quantity": 1}]})
    order_id = r.json()["id"]
    after = client.get("/dashboard/sales", headers=tokens["admin"]).json()["today"]
    assert after["orders"] == before["orders"] + 1
    assert after["revenue"] == before["revenue"] + 160000

    client.patch(f"/orders/{order_id}/status?status_value=3", headers=tokens["admin"])   # hủy
    cancelled = client.get("/dashboard/sales", headers=tokens["admin"]).json()["today"]
    assert cancelled["revenue"] == before["revenue"]
    assert cancelled["cancelled_orders"] == before["cancelled_orders"] + 1


def test_tong_doanh_thu_dashboard_khong_tinh_don_huy(client, tokens, products):
    before = client.get("/dashboard/metrics", headers=tokens["admin"]).json()["summary"]["revenue"]
    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": products["0108775044"], "quantity": 1}]})
    client.patch(f"/orders/{r.json()['id']}/status?status_value=3", headers=tokens["admin"])   # hủy
    after = client.get("/dashboard/metrics", headers=tokens["admin"]).json()["summary"]["revenue"]
    assert after == before


# ---------------------------------------------------------------- tồn kho

def _new_product(stock: int) -> str:
    import uuid
    from database import SessionLocal
    from models.product_model import Product
    db = SessionLocal()
    try:
        p = Product(id=uuid.uuid4(), article_id=None, prod_name="Kho test", price=100000,
                    is_active=True, quantity_in_stock=stock, sales_last_week=0)
        db.add(p)
        db.commit()
        return str(p.id)
    finally:
        db.close()


def _stock(client, pid: str) -> int:
    import uuid
    from database import SessionLocal
    from models.product_model import Product
    db = SessionLocal()
    try:
        return db.get(Product, uuid.UUID(pid)).quantity_in_stock
    finally:
        db.close()


def test_gio_hang_khong_tru_kho_dat_hang_moi_tru(client, tokens):
    pid = _new_product(3)
    assert client.post("/cart", headers=tokens["buyer"], json={"product_id": pid, "quantity": 2}).status_code == 201
    assert _stock(client, pid) == 3                                   # giỏ hàng không giữ hàng
    assert client.post("/cart", headers=tokens["buyer"], json={"product_id": pid, "quantity": 2}).status_code == 409  # 2+2 > 3
    client.delete(f"/cart/{pid}", headers=tokens["buyer"])
    assert _stock(client, pid) == 3

    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": pid, "quantity": 2}]})
    assert r.status_code == 201
    assert _stock(client, pid) == 1                                   # đặt hàng mới trừ kho


def test_dat_qua_ton_kho_bi_tu_choi(client, tokens):
    pid = _new_product(1)
    r = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": pid, "quantity": 2}]})
    assert r.status_code == 409
    assert _stock(client, pid) == 1


def test_huy_don_hoan_kho_mo_lai_tru_kho(client, tokens):
    pid = _new_product(2)
    order_id = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": pid, "quantity": 2}]}).json()["id"]
    assert _stock(client, pid) == 0
    client.patch(f"/orders/{order_id}/status?status_value=3", headers=tokens["admin"])   # hủy
    assert _stock(client, pid) == 2
    client.patch(f"/orders/{order_id}/status?status_value=3", headers=tokens["admin"])   # hủy lần 2: không hoàn thêm
    assert _stock(client, pid) == 2
    client.patch(f"/orders/{order_id}/status?status_value=0", headers=tokens["admin"])   # mở lại
    assert _stock(client, pid) == 0


# ---------------------------------------------------------------- nạp catalog không ghi đè chỉnh sửa của Admin

def test_nap_catalog_giu_chinh_sua_va_xoa_cua_admin(client, tokens, tmp_path):
    import csv
    from database import SessionLocal
    from models.product_model import Product
    from services.hm_pipeline_service import pipeline, product_id_for

    cols = ["article_id", "product_code", "prod_name", "product_type_name", "product_group_name", "colour_group_name",
            "graphical_appearance_name", "index_group_name", "detail_desc", "price", "sales_1w"]
    rows = [["0999000001", "0999000", "Goc A", "Top", "Garment Upper body", "Black", "Solid", "Ladieswear", "", "0.02", "5"],
            ["0999000002", "0999000", "Goc B", "Top", "Garment Upper body", "White", "Solid", "Ladieswear", "", "0.02", "7"]]

    def import_catalog(sales: str):
        for r in rows:
            r[-1] = sales
        with open(tmp_path / "catalog.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(cols)
            w.writerows(rows)
        db = SessionLocal()
        try:
            pipeline._import_catalog(db, tmp_path)
            db.commit()
        finally:
            db.close()

    import_catalog("5")
    a, b = str(product_id_for("0999000001")), str(product_id_for("0999000002"))
    assert client.put(f"/products/{a}", headers=tokens["admin"], json={"prod_name": "Admin sua", "price": 123000}).status_code == 200
    assert client.delete(f"/products/{b}", headers=tokens["admin"]).status_code == 200

    import_catalog("9")                                               # lần nạp run kế tiếp
    db = SessionLocal()
    try:
        pa, pb = db.get(Product, product_id_for("0999000001")), db.get(Product, product_id_for("0999000002"))
        assert (pa.prod_name, pa.price) == ("Admin sua", 123000)      # giữ chỉnh sửa của Admin
        assert pa.sales_last_week == 9                                # số liệu H&M vẫn được cập nhật
        assert pb.is_active is False                                  # sản phẩm đã xóa không hiện lại
    finally:
        db.close()


# ---------------------------------------------------------------- đánh giá gợi ý trên đơn web

def test_danh_gia_online_tinh_mon_mua_tung_duoc_goi_y(client, tokens, products):
    client.post("/auth/register", json={"username": "t_online", "email": "online@test.local", "password": "123456"})
    buyer = {"Authorization": "Bearer " + client.post(
        "/auth/login", data={"username": "t_online", "password": "123456"}).json()["access_token"]}
    me = client.get("/users/me", headers=buyer).json()["id"]
    metrics = lambda: client.get("/ai/metrics/online", headers=tokens["ds"]).json()  # noqa: E731
    assert client.get("/ai/metrics/online", headers=buyer).status_code == 403

    before = metrics()
    client.get(f"/products/{products['0108775015']}", headers=buyer)                 # xem → gợi ý màu 044
    ids = [r["product_id"] for r in client.get(f"/predict/{me}?k=5", headers=buyer).json()]
    assert products["0108775044"] in ids
    shown = metrics()["impressions"]
    assert shown == before["impressions"] + len(ids)
    client.get(f"/predict/{me}?k=5", headers=buyer)                                   # tải lại trang: không đếm trùng
    assert metrics()["impressions"] == shown

    for aid in ("0108775044", "0110065001"):                                         # 1 món được gợi ý, 1 món không
        assert client.post("/orders", headers=buyer, json={"items": [{"product_id": products[aid], "quantity": 1}]}).status_code == 201
    after = metrics()
    assert after["purchased_items"] == before["purchased_items"] + 2
    assert after["purchased_items_recommended"] == before["purchased_items_recommended"] + 1
    assert after["orders_with_recommended_item"] == before["orders_with_recommended_item"] + 1


# ---------------------------------------------------------------- endpoint theo user_id phải là chính chủ

def test_predict_va_feedback_chi_cho_chinh_chu(client, tokens, products):
    buyer = client.get("/users/me", headers=tokens["buyer"]).json()["id"]
    ds = client.get("/users/me", headers=tokens["ds"]).json()["id"]
    assert client.get(f"/predict/{buyer}").status_code == 401                          # không token
    assert client.get(f"/predict/{buyer}", headers=tokens["ds"]).status_code == 403    # người khác
    assert client.get(f"/predict/{buyer}", headers=tokens["admin"]).status_code == 200  # Admin được xem
    body = {"product_id": products["0108775015"], "rank": 1}
    assert client.post(f"/feedback/{ds}", headers=tokens["buyer"], json=body).status_code == 403
    assert client.post(f"/feedback/{buyer}", json=body).status_code == 401
    assert client.post(f"/feedback/{buyer}", headers=tokens["buyer"], json=body).status_code == 201


def test_activity_track_va_xai_explain(client, tokens, products):
    buyer_id = client.get("/users/me", headers=tokens["buyer"]).json()["id"]
    # Chỉ Data Scientist (hoặc Admin) được xem activity-track và explain
    assert client.get("/ai/activity-track", headers=tokens["buyer"]).status_code == 403
    assert client.get(f"/ai/explain/{buyer_id}/{products['0108775044']}", headers=tokens["buyer"]).status_code == 403

    # Tạo tương tác xem + mua rồi kiểm tra activity-track & explain
    client.get(f"/products/{products['0108775015']}", headers=tokens["buyer"])
    track = client.get("/ai/activity-track?event_type=views", headers=tokens["ds"])
    assert track.status_code == 200
    body = track.json()
    assert body["summary"]["views"] >= 1
    assert any(e["event_type"] == "VIEWED" for e in body["events"])

    # Giải thích cho biến thể cùng product_code (0108775044): phải có session_boost > 0 từ lượt xem 0108775015
    exp = client.get(f"/ai/explain/{buyer_id}/{products['0108775044']}", headers=tokens["ds"])
    assert exp.status_code == 200
    ex = exp.json()
    assert ex["session_boost"] > 0
    assert any(f["kind"] == "session" for f in ex["factors"])


# ---------------------------------------------------------------- scheduler chạy bù & encoding stdout

def test_scheduler_chay_bu_va_khong_vo_vi_stdout_cp1252(monkeypatch):
    import io
    import sys
    from datetime import datetime
    from services.hm_pipeline_service import pipeline

    orig_state = dict(pipeline.state)
    orig_config = dict(pipeline.state["config"])
    calls = []
    should_fail = {"flag": True}

    def fake_trigger(source="manual"):
        calls.append(source)
        if should_fail["flag"]:
            raise RuntimeError("trigger loi tam thoi")
        return {"run_id": "run_test", "message": "ok"}

    monkeypatch.setattr(pipeline, "trigger", fake_trigger)
    monkeypatch.setattr(pipeline, "is_running", lambda: False)
    buf = io.TextIOWrapper(io.BytesIO(), encoding="cp1252", errors="strict")
    monkeypatch.setattr(sys, "stdout", buf)

    try:
        pipeline.state["config"] = {**orig_config, "schedule_enabled": True, "schedule_time": "02:00"}
        pipeline.state["last_scheduled_date"] = "2026-11-16"

        # Nếu trigger lỗi, không đánh dấu đã chạy để lần sau còn thử lại
        try:
            pipeline._scheduler_tick(datetime(2026, 11, 17, 4, 0, 0))
        except RuntimeError:
            pass
        assert pipeline.state["last_scheduled_date"] == "2026-11-16"
        assert calls == ["schedule"]

        # Chạy bù thành công ngay cả khi stdout chỉ hỗ trợ cp1252
        should_fail["flag"] = False
        pipeline._scheduler_tick(datetime(2026, 11, 17, 4, 0, 30))
        assert calls == ["schedule", "schedule"]
        assert pipeline.state["last_scheduled_date"] == "2026-11-17"

        # Cùng ngày không chạy lặp lại, qua ngày mới 02:00 thì chạy lại đúng lịch
        pipeline._scheduler_tick(datetime(2026, 11, 17, 4, 1, 0))
        assert len(calls) == 2
        pipeline._scheduler_tick(datetime(2026, 11, 18, 2, 0, 0))
        assert len(calls) == 3
        assert pipeline.state["last_scheduled_date"] == "2026-11-18"
    finally:
        pipeline.state = orig_state
        pipeline.state["config"] = orig_config
        pipeline._save()


def test_order_va_feedback_tra_ve_username(client, tokens):
    buyer_me = client.get("/users/me", headers=tokens["buyer"]).json()
    pid = _new_product(5)

    r_order = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": pid, "quantity": 1}]})
    assert r_order.status_code == 201
    order_id = r_order.json()["id"]
    assert any(o["id"] == order_id and o["username"] == buyer_me["username"] for o in client.get("/orders", headers=tokens["admin"]).json())
    assert any(o["id"] == order_id and o["username"] == buyer_me["username"] for o in client.get("/orders/me", headers=tokens["buyer"]).json())

    r_fb = client.post(f"/feedback/{buyer_me['id']}", headers=tokens["buyer"], json={
        "product_id": pid, "rank": 5, "comment": "Chất vải đẹp, đúng size",
    })
    assert r_fb.status_code == 201
    fb_list = client.get(f"/feedback/product/{pid}").json()
    assert any(
        f["user_id"] == buyer_me["id"] and f["username"] == buyer_me["username"] and f["comment"] == "Chất vải đẹp, đúng size"
        for f in fb_list
    )
    prod = client.get(f"/products/{pid}", headers=tokens["buyer"]).json()
    assert prod["rating_avg"] == 5.0
    assert prod["review_count"] == 1

    r_upd = client.put(f"/feedback/{buyer_me['id']}/{pid}", headers=tokens["buyer"], json={
        "rank": 4, "comment": "Đã sửa nhận xét",
    })
    assert r_upd.status_code == 200
    assert r_upd.json()["comment"] == "Đã sửa nhận xét"
    assert client.get(f"/products/{pid}", headers=tokens["buyer"]).json()["rating_avg"] == 4.0

    # Gửi comment=null để xóa trắng nhận xét đã lưu
    r_clr = client.put(f"/feedback/{buyer_me['id']}/{pid}", headers=tokens["buyer"], json={
        "rank": 4, "comment": None,
    })
    assert r_clr.status_code == 200
    assert r_clr.json()["comment"] is None


def test_phan_quyen_ds_khong_tao_view_khong_feedback_va_don_completed_khoa_huy(client, tokens, products):
    ds_me = client.get("/users/me", headers=tokens["ds"]).json()
    pid = products["0108775015"]
    assert client.post(f"/feedback/{ds_me['id']}", headers=tokens["ds"], json={"product_id": pid, "rank": 5}).status_code == 403

    before_views = client.get("/ai/activity-track?event_type=views", headers=tokens["ds"]).json()["summary"]["views"]
    assert client.get(f"/products/{pid}", headers=tokens["ds"]).status_code == 200
    after_views = client.get("/ai/activity-track?event_type=views", headers=tokens["ds"]).json()["summary"]["views"]
    assert after_views == before_views

    # Đơn COMPLETED không được phép hủy hoàn kho
    order_id = client.post("/orders", headers=tokens["buyer"], json={"items": [{"product_id": pid, "quantity": 1}]}).json()["id"]
    assert client.patch(f"/orders/{order_id}/status?status_value=2", headers=tokens["admin"]).status_code == 200
    assert client.patch(f"/orders/{order_id}/status?status_value=3", headers=tokens["admin"]).status_code == 409


def test_rerank_explain_khop_diem_va_online_eval_chinh_xac(client, tokens):
    from datetime import datetime, timedelta, timezone
    import uuid
    from database import SessionLocal
    from models.interaction_model import Interaction, InteractionType
    from models.product_model import Product
    from models.impression_model import RecommendationImpression
    from models.user_model import User
    from services import online_eval_service as oe, session_rerank as sr

    db = SessionLocal()
    try:
        buyer = db.query(User).filter(User.username == "t_buyer").first()
        p1 = Product(id=uuid.uuid4(), product_code="9990011", prod_name="Ao A", price=100000, is_active=True, quantity_in_stock=10)
        p2 = Product(id=uuid.uuid4(), product_code="9990011", prod_name="Ao B", price=100000, is_active=True, quantity_in_stock=10)
        p_neg = Product(id=uuid.uuid4(), product_code="9990011", prod_name="Ao C", price=100000, is_active=True, quantity_in_stock=10)
        db.add_all([p1, p2, p_neg])
        db.flush()

        now = datetime.now(timezone.utc)
        db.add(Interaction(user_id=buyer.id, product_id=p1.id, interaction_type=InteractionType.VIEWED, created_at=now))
        db.add(Interaction(user_id=buyer.id, product_id=p_neg.id, interaction_type=InteractionType.REMOVED_FROM_CART, created_at=now))
        db.add(RecommendationImpression(user_id=buyer.id, product_id=p2.id, rank=1, shown_at=now - timedelta(days=1)))
        db.commit()

        ranked = sr.rerank(db, buyer.id, [sr.Scored(p2, 0.0)], 5)
        exp = oe.explain_pair(db, buyer.id, p2.id)
        assert exp["session_boost"] == 0.25
        assert round(ranked[0].score, 4) == exp["final_score"]

        metrics = oe.online_metrics(db, days=30)
        assert metrics["conversion_rate"] is None or metrics["conversion_rate"] <= 1.0

        track = oe.activity_track(db, days=30, limit=1, event_type="views")
        assert len(track["events"]) <= 1
        assert track["summary"]["views"] >= 1
    finally:
        db.close()


# ---------------------------------------------------------------- các lỗi P1-P3 sau audit Codex CLI

def test_san_pham_an_mem_bi_chan_o_chi_tiet_wishlist_va_gio(client, tokens):
    from database import SessionLocal
    from models.product_model import Product
    from models.user_model import User
    from services import session_rerank as sr

    pid = _new_product(5)
    assert client.post("/cart", headers=tokens["buyer"], json={"product_id": pid, "quantity": 1}).status_code == 201
    assert client.delete(f"/products/{pid}", headers=tokens["admin"]).status_code == 200

    # Buyer không mở được chi tiết, không thêm wishlist, không sửa số lượng món đã ẩn
    assert client.get(f"/products/{pid}", headers=tokens["buyer"]).status_code == 404
    assert client.get(f"/products/{pid}", headers=tokens["admin"]).status_code == 200
    assert client.post("/wishlist", headers=tokens["buyer"], json={"product_id": pid}).status_code == 422
    assert client.patch(f"/cart/{pid}", headers=tokens["buyer"], json={"product_id": pid, "quantity": 2}).status_code == 422

    # Nhánh sớm session_rerank (chưa có anchors/blocked) cũng phải lọc bỏ sản phẩm ẩn
    client.post("/auth/register", json={"username": "t_clean_rerank", "email": "clean_rerank@test.local", "password": "123456"})
    db = SessionLocal()
    try:
        u = db.query(User).filter_by(username="t_clean_rerank").first()
        p_hidden = db.get(Product, __import__("uuid").UUID(pid))
        assert sr.rerank(db, u.id, [sr.Scored(p_hidden, 0.9)], 5) == []
    finally:
        db.close()


def test_idempotency_key_chong_tao_don_trung_va_tru_kho_hai_lan(client, tokens):
    pid = _new_product(5)
    hdrs = {**tokens["buyer"], "Idempotency-Key": "checkout-retry-key-001"}
    r1 = client.post("/orders", headers=hdrs, json={"items": [{"product_id": pid, "quantity": 2}]})
    r2 = client.post("/orders", headers=hdrs, json={"items": [{"product_id": pid, "quantity": 2}]})
    assert r1.status_code == 201 and r2.status_code == 201
    assert r1.json()["id"] == r2.json()["id"]
    assert _stock(client, pid) == 3  # chỉ trừ đúng 1 lần


def test_xoa_buyer_hoan_ton_kho_don_dang_mo(client, tokens):
    pid = _new_product(4)
    reg = client.post("/auth/register", json={"username": "t_del_buyer", "email": "del_buyer@test.local", "password": "123456"})
    uid = reg.json()["id"]
    tok = client.post("/auth/login", data={"username": "t_del_buyer", "password": "123456"}).json()["access_token"]
    r_ord = client.post("/orders", headers={"Authorization": f"Bearer {tok}"}, json={"items": [{"product_id": pid, "quantity": 3}]})
    assert r_ord.status_code == 201
    assert _stock(client, pid) == 1

    assert client.delete(f"/users/{uid}", headers=tokens["admin"]).status_code == 200
    assert _stock(client, pid) == 4  # hoàn đủ 3 món về kho


def test_chan_gia_ton_am_gio_chay_va_k_khong_hop_le(client, tokens):
    # POST/PUT sản phẩm chặn giá âm và tồn âm
    assert client.post("/products/", headers=tokens["admin"], json={"prod_name": "Bad", "price": -10, "quantity_in_stock": 1}).status_code == 422
    pid = _new_product(2)
    assert client.put(f"/products/{pid}", headers=tokens["admin"], json={"price": -1}).status_code == 422
    assert client.put(f"/products/{pid}", headers=tokens["admin"], json={"quantity_in_stock": -5}).status_code == 422

    # Lịch chạy chặn giờ không hợp lệ như 25:00
    assert client.put("/ai/training/config", headers=tokens["ds"], json={"schedule_time": "25:00"}).status_code == 422

    # /predict chặn k <= 0
    me = client.get("/users/me", headers=tokens["buyer"]).json()["id"]
    assert client.get(f"/predict/{me}?k=0", headers=tokens["buyer"]).status_code == 422

    # report_path chặn tên không phải PNG / traversal
    assert client.get("/ai/reports/run_1/original/summary.json").status_code == 404
    assert client.get("/ai/reports/..%2F..%2Fetc/original/a.png").status_code == 404


def test_catalog_phan_trang_va_facets_sql(client, products):
    r_cat = client.get("/products/catalog?q=Strap&sort=price_asc&page=1&page_size=1")
    assert r_cat.status_code == 200
    body = r_cat.json()
    assert body["total"] >= 2
    assert len(body["items"]) == 1
    assert "strap" in body["items"][0]["prod_name"].lower()

    # Sản phẩm ẩn (0111565001) không xuất hiện trong /products/catalog
    r_hid = client.get("/products/catalog?q=Stockings")
    assert r_hid.status_code == 200
    assert all(p["article_id"] != "0111565001" for p in r_hid.json()["items"])

    r_fac = client.get("/products/facets")
    assert r_fac.status_code == 200
    fac = r_fac.json()
    assert "Ladieswear" in fac["index_groups"]
    assert fac["total"] >= 3
