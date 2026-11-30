"""Chuyển toàn bộ dữ liệu từ SQLite (recommendation_system.db) sang PostgreSQL (vd Neon / Supabase).

Cách chạy (từ thư mục gốc repo hoặc backend/):
    cd backend
    python scripts/migrate_sqlite_to_postgres.py --target "postgresql://..." [--truncate]

Hoặc truyền qua biến môi trường TARGET_DATABASE_URL để tránh lưu URL chứa mật khẩu vào lịch sử shell.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from sqlalchemy import create_engine, func, select, text

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database import Base  # noqa: E402
from models import (  # noqa: E402, F401 — nạp đủ toàn bộ bảng vào Base.metadata
    cart_model,
    feedback_model,
    hm_model,
    impression_model,
    interaction_model,
    model_ai_model,
    order_model,
    product_model,
    recommendation_model,
    sales_model,
    user_model,
    wishlist_model,
)

BATCH_SIZE = 1000
AUTO_ID_TABLES = ("carts", "order_items", "recommendation_impressions", "sales_periods")


def _normalize_pg_url(url: str) -> str:
    url = url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg2://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg2://" + url[len("postgresql://"):]
    return url


def _ensure_indexes(pg_engine) -> None:
    with pg_engine.begin() as conn:
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_feedbacks_product_id ON feedbacks (product_id)"))
        conn.execute(text(
            "CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_user_idempotency "
            "ON orders (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL"
        ))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_sales ON products (is_active, sales_last_week DESC)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_price ON products (is_active, price)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_created ON products (is_active, created_at DESC)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_index_group ON products (is_active, index_group_name)"))


def migrate(source_path: Path, target_url: str, truncate: bool = False) -> None:
    if not source_path.exists():
        raise FileNotFoundError(f"Không tìm thấy file SQLite nguồn: {source_path}")

    pg_url = _normalize_pg_url(target_url)
    if not pg_url.startswith("postgresql"):
        raise ValueError("TARGET_DATABASE_URL phải là chuỗi kết nối PostgreSQL (postgresql://...)")

    src_engine = create_engine(f"sqlite:///{source_path.resolve()}")
    pg_engine = create_engine(pg_url, pool_pre_ping=True)

    print(f"Nguồn SQLite : {source_path.resolve()}")
    print("Đang tạo bảng và index trên PostgreSQL...")
    Base.metadata.create_all(bind=pg_engine)
    _ensure_indexes(pg_engine)

    tables = list(Base.metadata.sorted_tables)
    if truncate:
        print("Đang xóa dữ liệu cũ trên PostgreSQL (--truncate)...")
        with pg_engine.begin() as pg_conn:
            for table in reversed(tables):
                pg_conn.execute(table.delete())

    print("\nBắt đầu sao chép dữ liệu theo thứ tự khóa ngoại:")
    for table in tables:
        with src_engine.connect() as src_conn:
            rows = src_conn.execute(select(table)).mappings().all()
        with pg_engine.begin() as pg_conn:
            existing = pg_conn.execute(select(func.count()).select_from(table)).scalar() or 0
            if existing > 0 and not truncate:
                print(f"  - {table.name:28s}: bỏ qua (đích đã có {existing:,} dòng; dùng --truncate để ghi đè)")
                continue
            total = len(rows)
            for i in range(0, total, BATCH_SIZE):
                chunk = [dict(r) for r in rows[i : i + BATCH_SIZE]]
                if chunk:
                    pg_conn.execute(table.insert(), chunk)
            after = pg_conn.execute(select(func.count()).select_from(table)).scalar() or 0
            status = "OK" if after == total else f"LECH ({after} != {total})"
            print(f"  - {table.name:28s}: {total:>7,} -> {after:>7,} [{status}]")

    print("\nĐang đồng bộ sequence cho các bảng tự tăng ID...")
    with pg_engine.begin() as pg_conn:
        for tname in AUTO_ID_TABLES:
            pg_conn.execute(text(
                f"SELECT setval(pg_get_serial_sequence('{tname}', 'id'), "
                f"COALESCE((SELECT MAX(id) FROM {tname}), 1), "
                f"(SELECT COUNT(*) > 0 FROM {tname}))"
            ))
    print("Hoàn tất chuyển dữ liệu sang PostgreSQL!")


def main() -> None:
    parser = argparse.ArgumentParser(description="Chuyển dữ liệu từ SQLite sang PostgreSQL (Neon/Supabase)")
    parser.add_argument(
        "--source",
        default=str(BACKEND_DIR / "recommendation_system.db"),
        help="Đường dẫn file SQLite nguồn (mặc định: backend/recommendation_system.db)",
    )
    parser.add_argument(
        "--target",
        default=os.getenv("TARGET_DATABASE_URL", ""),
        help="Chuỗi kết nối PostgreSQL đích (hoặc đặt biến môi trường TARGET_DATABASE_URL)",
    )
    parser.add_argument(
        "--truncate",
        action="store_true",
        help="Xóa dữ liệu cũ trên PostgreSQL trước khi chép đè",
    )
    args = parser.parse_args()
    if not args.target:
        parser.error("Cần truyền --target 'postgresql://...' hoặc đặt biến môi trường TARGET_DATABASE_URL")
    migrate(Path(args.source), args.target, truncate=args.truncate)


if __name__ == "__main__":
    main()
