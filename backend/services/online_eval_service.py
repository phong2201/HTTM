"""Đánh giá gợi ý trên đơn mua thật của web (online), bổ sung cho MAP@12 offline trên dữ liệu H&M.

- Mỗi lần /predict trả gợi ý cho người mua → ghi các món vào `recommendation_impressions`
  (bỏ qua món đã ghi cho cùng người trong DEDUP_MINUTES phút gần nhất để trang tải lại không làm phồng số).
- Một món trong đơn mua (không hủy) được tính là "trúng gợi ý" nếu món đó đã được gợi ý cho chính người mua
  trong ATTRIBUTION_DAYS ngày trước thời điểm đặt hàng.
Không đụng tới train/val/test của pipeline → không ảnh hưởng số liệu offline.
"""
from __future__ import annotations

from bisect import bisect_right
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from models.impression_model import RecommendationImpression
from models.model_ai_model import ModelVersion
from models.order_model import Order, OrderItem, OrderStatus

DEDUP_MINUTES = 30
ATTRIBUTION_DAYS = 7


def _utc_naive(ts: datetime) -> datetime:
    """SQLite trả giờ UTC không kèm múi giờ; Postgres trả kèm múi giờ → đưa về UTC naive để so sánh."""
    return ts.astimezone(timezone.utc).replace(tzinfo=None) if ts.tzinfo else ts


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def log_impressions(db: Session, user_id: UUID, recs: list[dict]) -> int:
    """Ghi các món vừa gợi ý cho người mua. Trả số dòng đã ghi."""
    if not recs:
        return 0
    since = _now() - timedelta(minutes=DEDUP_MINUTES)
    recent = {pid for (pid,) in db.query(RecommendationImpression.product_id)
              .filter(RecommendationImpression.user_id == user_id, RecommendationImpression.shown_at >= since)}
    version = db.query(ModelVersion.id).filter(ModelVersion.is_active.is_(True)).scalar()
    rows = [RecommendationImpression(user_id=user_id, product_id=r["product_id"], rank=r["rank"], version_id=version)
            for r in recs if r["product_id"] not in recent]
    if rows:
        db.add_all(rows)
        db.commit()
    return len(rows)


def online_metrics(db: Session, days: int = 30) -> dict:
    now = _now()
    since = now - timedelta(days=days)
    attribution = timedelta(days=ATTRIBUTION_DAYS)

    lines = (db.query(Order.id, Order.user_id, Order.order_date, OrderItem.product_id)
               .join(OrderItem, OrderItem.order_id == Order.id)
               .filter(Order.order_date >= since, Order.status != OrderStatus.CANCELLED)
               .all())

    shown: dict[tuple, list[datetime]] = defaultdict(list)
    for user_id, product_id, shown_at in (db.query(RecommendationImpression.user_id, RecommendationImpression.product_id,
                                                   RecommendationImpression.shown_at)
                                          .filter(RecommendationImpression.shown_at >= since - attribution)):
        shown[(user_id, product_id)].append(_utc_naive(shown_at))
    for times in shown.values():
        times.sort()

    def was_recommended(user_id, product_id, at: datetime) -> bool:
        times = shown.get((user_id, product_id))
        if not times:
            return False
        i = bisect_right(times, at)          # lần gợi ý gần nhất không sau thời điểm mua
        return i > 0 and at - times[i - 1] <= attribution

    hits = 0
    orders: dict = {}
    converted_pairs: set = set()
    daily: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for order_id, user_id, order_date, product_id in lines:
        at = _utc_naive(order_date)
        hit = was_recommended(user_id, product_id, at)
        hits += hit
        orders[order_id] = orders.get(order_id, False) or hit
        if hit:
            converted_pairs.add((user_id, product_id))
        day = daily[at.date().isoformat()]
        day[0] += 1
        day[1] += hit

    pairs_in_window = {k for k, times in shown.items() if times and times[-1] >= since}
    impressions = sum(1 for times in shown.values() for t in times if t >= since)
    n_lines, n_orders = len(lines), len(orders)
    return {
        "window_days": days,
        "attribution_days": ATTRIBUTION_DAYS,
        "impressions": impressions,
        "recommended_pairs": len(pairs_in_window),
        "buyers_reached": len({u for u, _ in pairs_in_window}),
        "purchased_items": n_lines,
        "purchased_items_recommended": hits,
        "hit_rate": hits / n_lines if n_lines else None,
        "orders": n_orders,
        "orders_with_recommended_item": sum(orders.values()),
        "order_hit_rate": sum(orders.values()) / n_orders if n_orders else None,
        "conversion_rate": len(converted_pairs) / len(pairs_in_window) if pairs_in_window else None,
        "daily": [{"day": d, "purchased_items": v[0], "recommended": v[1]} for d, v in sorted(daily.items())],
    }
