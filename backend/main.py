import sys
import uvicorn
from contextlib import asynccontextmanager

# Windows + concurrently chạy qua pipe mặc định dùng cp1252 → ép UTF-8 để log tiếng Việt không văng UnicodeEncodeError
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from sqlalchemy import inspect, text

from database import engine, Base
from database import SessionLocal
from models.user_model import User, Role
from core.security import get_password_hash
# Import router
from routers import auth, product, wishlist, cart, order, dashboard, user
from routers import recommendation
from routers import feedback
from routers import hm_ai
from models import hm_model, sales_model, impression_model  # noqa: F401 — tạo bảng user_customer_links, sales_*, recommendation_impressions
from services.hm_pipeline_service import pipeline
from services import sales_service

Base.metadata.create_all(bind=engine)


def ensure_schema_columns():
    fb_cols = {c["name"] for c in inspect(engine).get_columns("feedbacks")}
    ord_cols = {c["name"] for c in inspect(engine).get_columns("orders")}
    with engine.begin() as conn:
        if "comment" not in fb_cols:
            conn.execute(text("ALTER TABLE feedbacks ADD COLUMN comment TEXT"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_feedbacks_product_id ON feedbacks (product_id)"))
        if "idempotency_key" not in ord_cols:
            conn.execute(text("ALTER TABLE orders ADD COLUMN idempotency_key VARCHAR(128)"))
        conn.execute(text(
            "CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_user_idempotency "
            "ON orders (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL"
        ))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_sales ON products (is_active, sales_last_week DESC)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_price ON products (is_active, price)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_created ON products (is_active, created_at DESC)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_products_active_index_group ON products (is_active, index_group_name)"))


ensure_schema_columns()


def ensure_default_admin():
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "kuroisme").first()
        if not admin:
            admin = User(
                username="kuroisme",
                email="kuroisme@example.com",
                password_hash=get_password_hash("123456"),
                role_id=Role.ADMIN,
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()


ensure_default_admin()

def ensure_image_urls():
    """Đồng bộ prefix URL ảnh sản phẩm khi chạy production (IMAGES_BASE_URL / PUBLIC_BASE_URL)."""
    images_cdn = settings.IMAGES_BASE_URL.rstrip("/")
    target_prefix = images_cdn if images_cdn else f"{settings.PUBLIC_BASE_URL.rstrip('/')}/images"
    if not target_prefix or target_prefix in ("http://127.0.0.1:8000/images", "http://localhost:8000/images"):
        return
    with engine.begin() as conn:
        for old_prefix in ("http://127.0.0.1:8000/images", "http://localhost:8000/images"):
            conn.execute(
                text(
                    "UPDATE products SET image_url = REPLACE(image_url, :old, :new) "
                    "WHERE image_url LIKE :pattern"
                ),
                {"old": old_prefix, "new": target_prefix, "pattern": f"{old_prefix}/%"},
            )


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_image_urls()
    pipeline.start_scheduler()  # lịch chạy pipeline H&M (mặc định 02:00)
    sales_service.start_scheduler()  # tổng hợp doanh số theo ngày + chốt sổ tháng/năm
    yield


app = FastAPI(
    lifespan=lifespan,
    title="Intelligent System API",
    description="Backend API cho hệ thống Recommendation",
    version="1.0.0"
)

PROJECT_ROOT = Path(__file__).resolve().parents[1]
IMAGES_DIR = PROJECT_ROOT / "data_scientist" / "images"
IMAGES_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/images", StaticFiles(directory=str(IMAGES_DIR)), name="images")

from core.config import settings

_extra_origins = [o.strip().rstrip("/") for o in settings.CORS_ORIGINS.split(",") if o.strip()]
_allowed_origins = list(dict.fromkeys([
    settings.PUBLIC_BASE_URL.rstrip("/"),
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    *_extra_origins,
]))

app.add_middleware(GZipMiddleware, minimum_size=1000)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["Authentication"])
app.include_router(hm_ai.router)
app.include_router(product.router, prefix="/products", tags=["Products"])
app.include_router(wishlist.router, prefix="/wishlist", tags=["Wishlist"])
app.include_router(cart.router, prefix="/cart", tags=["Cart"])
app.include_router(order.router)
app.include_router(dashboard.router)
app.include_router(user.router, prefix="/users", tags=["Users"])
app.include_router(recommendation.router)
app.include_router(feedback.router)

@app.get("/", tags=["Health Check"])
async def root():
    return {"message": "Welcome to the Intelligent System API!"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
