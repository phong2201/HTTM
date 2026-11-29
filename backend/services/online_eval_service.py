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

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models.feedback_model import Feedback
from models.impression_model import RecommendationImpression
from models.interaction_model import Interaction, InteractionType
from models.model_ai_model import ModelVersion
from models.order_model import Order, OrderItem, OrderStatus
from models.product_model import Product
from models.recommendation_model import UserRecommendation
from models.user_model import User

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

    def matched_impression(user_id, product_id, at: datetime) -> datetime | None:
        times = shown.get((user_id, product_id))
        if not times:
            return None
        i = bisect_right(times, at)          # lần gợi ý gần nhất không sau thời điểm mua
        if i > 0 and at - times[i - 1] <= attribution:
            return times[i - 1]
        return None

    hits = 0
    orders: dict = {}
    converted_in_window: set = set()
    daily: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for order_id, user_id, order_date, product_id in lines:
        at = _utc_naive(order_date)
        imp_at = matched_impression(user_id, product_id, at)
        hit = imp_at is not None
        hits += hit
        orders[order_id] = orders.get(order_id, False) or hit
        if imp_at is not None and imp_at >= since:
            converted_in_window.add((user_id, product_id))
        day = daily[at.date().isoformat()]
        day[0] += 1
        day[1] += hit

    pairs_in_window = {k for k, times in shown.items() if any(t >= since for t in times)}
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
        "conversion_rate": len(converted_in_window) / len(pairs_in_window) if pairs_in_window else None,
        "daily": [{"day": d, "purchased_items": v[0], "recommended": v[1]} for d, v in sorted(daily.items())],
    }


def _attribution_index(db: Session, since: datetime, attribution: timedelta) -> dict[tuple, list[datetime]]:
    shown: dict[tuple, list[datetime]] = defaultdict(list)
    for uid, pid, shown_at in (db.query(RecommendationImpression.user_id, RecommendationImpression.product_id,
                                        RecommendationImpression.shown_at)
                               .filter(RecommendationImpression.shown_at >= since - attribution)):
        shown[(uid, pid)].append(_utc_naive(shown_at))
    for times in shown.values():
        times.sort()
    return shown


def _was_recommended(shown: dict[tuple, list[datetime]], user_id, product_id, at: datetime, attribution: timedelta) -> bool:
    times = shown.get((user_id, product_id))
    if not times:
        return False
    i = bisect_right(times, at)
    return i > 0 and at - times[i - 1] <= attribution


def activity_track(db: Session, days: int = 30, limit: int = 60, event_type: str | None = None) -> dict:
    """Theo dõi luồng hoạt động thực tế trên web (xem, giỏ, wishlist, mua hàng) tách biệt dữ liệu H&M 2020."""
    now = _now()
    since = now - timedelta(days=days)
    attribution = timedelta(days=ATTRIBUTION_DAYS)
    shown = _attribution_index(db, since, attribution)

    summary = {"total": 0, "views": 0, "cart_wishlist": 0, "purchases": 0}
    daily: dict[str, dict[str, int]] = defaultdict(lambda: {"views": 0, "cart_wishlist": 0, "purchases": 0})

    # Tính summary & phân bố ngày trên toàn cửa sổ (không cắt theo limit)
    for itype, created_at in (
        db.query(Interaction.interaction_type, Interaction.created_at)
        .filter(Interaction.created_at >= since, Interaction.interaction_type.in_([
            InteractionType.VIEWED, InteractionType.ADDED_TO_CART, InteractionType.ADDED_TO_WISHLIST,
        ]))
        .all()
    ):
        ename = itype.name if hasattr(itype, "name") else str(itype)
        day_key = _utc_naive(created_at).date().isoformat()
        bucket = "views" if ename == "VIEWED" else "cart_wishlist"
        summary["total"] += 1
        summary[bucket] += 1
        daily[day_key][bucket] += 1

    for (order_date,) in (
        db.query(Order.order_date)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .filter(Order.order_date >= since, Order.status != OrderStatus.CANCELLED)
        .all()
    ):
        day_key = _utc_naive(order_date).date().isoformat()
        summary["total"] += 1
        summary["purchases"] += 1
        daily[day_key]["purchases"] += 1

    # Chỉ truy vấn các loại sự kiện phù hợp với bộ lọc rồi mới áp LIMIT
    raw_events: list[tuple[str, dict]] = []
    if event_type in (None, "all", "views", "cart_wishlist"):
        allowed_types = (
            [InteractionType.VIEWED]
            if event_type == "views"
            else [InteractionType.ADDED_TO_CART, InteractionType.ADDED_TO_WISHLIST,
                  InteractionType.REMOVED_FROM_CART, InteractionType.REMOVED_FROM_WISHLIST]
            if event_type == "cart_wishlist"
            else [InteractionType.VIEWED, InteractionType.ADDED_TO_CART, InteractionType.ADDED_TO_WISHLIST,
                  InteractionType.REMOVED_FROM_CART, InteractionType.REMOVED_FROM_WISHLIST]
        )
        interactions = (
            db.query(Interaction, User.username, Product)
            .join(User, User.id == Interaction.user_id)
            .join(Product, Product.id == Interaction.product_id)
            .filter(Interaction.created_at >= since, Interaction.interaction_type.in_(allowed_types))
            .order_by(Interaction.created_at.desc())
            .limit(limit)
            .all()
        )
        for inter, username, prod in interactions:
            etype = inter.interaction_type.name if hasattr(inter.interaction_type, "name") else str(inter.interaction_type)
            at = _utc_naive(inter.created_at)
            raw_events.append((at.isoformat() + "Z", {
                "id": f"int-{inter.id}",
                "timestamp": at.isoformat() + "Z",
                "user_id": str(inter.user_id),
                "_uid": inter.user_id,
                "_pid": inter.product_id,
                "_at": at,
                "username": username,
                "event_type": etype,
                "product_id": str(inter.product_id),
                "product_name": prod.prod_name,
                "product_code": prod.product_code,
                "product_group": prod.product_group_name,
                "price": float(prod.price),
            }))

    if event_type in (None, "all", "purchases"):
        order_rows = (
            db.query(OrderItem, Order, User.username, Product)
            .join(Order, Order.id == OrderItem.order_id)
            .join(User, User.id == Order.user_id)
            .join(Product, Product.id == OrderItem.product_id)
            .filter(Order.order_date >= since, Order.status != OrderStatus.CANCELLED)
            .order_by(Order.order_date.desc())
            .limit(limit)
            .all()
        )
        for item, order, username, prod in order_rows:
            at = _utc_naive(order.order_date)
            raw_events.append((at.isoformat() + "Z", {
                "id": f"ord-{order.id}-{item.id}",
                "timestamp": at.isoformat() + "Z",
                "user_id": str(order.user_id),
                "_uid": order.user_id,
                "_pid": item.product_id,
                "_at": at,
                "username": username,
                "event_type": "PURCHASED",
                "product_id": str(item.product_id),
                "product_name": prod.prod_name,
                "product_code": prod.product_code,
                "product_group": prod.product_group_name,
                "price": float(item.subtotal),
            }))

    raw_events.sort(key=lambda pair: pair[0], reverse=True)
    picked = [ev for _, ev in raw_events[:limit]]

    # Chỉ nạp điểm RF cho đúng các cặp user có trong danh sách trả về
    active_version = db.query(ModelVersion.id).filter(ModelVersion.is_active.is_(True)).scalar()
    rec_map: dict[tuple, tuple[float, int]] = {}
    if active_version and picked:
        user_ids = list({ev["_uid"] for ev in picked})
        for uid, pid, score, rank in db.query(
            UserRecommendation.user_id, UserRecommendation.product_id, UserRecommendation.score, UserRecommendation.rank
        ).filter(UserRecommendation.version_id == active_version, UserRecommendation.user_id.in_(user_ids)):
            rec_map[(uid, pid)] = (float(score), int(rank))

    events: list[dict] = []
    for ev in picked:
        uid = ev.pop("_uid")
        pid = ev.pop("_pid")
        at = ev.pop("_at")
        rf = rec_map.get((uid, pid))
        ev["rf_score"] = round(rf[0], 4) if rf else None
        ev["rf_rank"] = rf[1] if rf else None
        ev["was_recommended"] = _was_recommended(shown, uid, pid, at, attribution)
        events.append(ev)

    return {
        "window_days": days,
        "summary": summary,
        "daily_activity": [{"day": d, **v} for d, v in sorted(daily.items())],
        "events": events,
    }


def explain_pair(db: Session, user_id: UUID, product_id: UUID) -> dict:
    """Giải thích XAI cho cặp (user, product): RF base score + Session Rerank boost + Penalty."""
    from services.session_rerank import (
        BOOST_SCALE, EVENT_WEIGHT, HALF_LIFE_DAYS, LOOKBACK_DAYS, MAX_EVENTS,
        _age_days, _similarity, product_code,
    )

    user = db.query(User).filter(User.id == user_id).first()
    product = db.query(Product).filter(Product.id == product_id).first()
    if not user or not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy user hoặc sản phẩm")

    now = datetime.now(timezone.utc)
    active_version = db.query(ModelVersion).filter(ModelVersion.is_active.is_(True)).first()
    rec = (
        db.query(UserRecommendation)
        .filter(UserRecommendation.user_id == user_id, UserRecommendation.product_id == product_id,
                UserRecommendation.version_id == active_version.id)
        .first()
        if active_version else None
    )
    rf_score = float(rec.score) if rec else 0.0
    rf_rank = int(rec.rank) if rec else None

    events = (
        db.query(Interaction)
        .filter(Interaction.user_id == user_id, Interaction.interaction_type.in_(list(EVENT_WEIGHT)))
        .order_by(Interaction.created_at.desc())
        .limit(MAX_EVENTS)
        .all()
    )
    anchors: dict[UUID, float] = defaultdict(float)
    anchor_ages: dict[UUID, float] = {}
    for e in events:
        age = _age_days(e.created_at, now)
        if age <= LOOKBACK_DAYS:
            anchors[e.product_id] += EVENT_WEIGHT[e.interaction_type] * 0.5 ** (age / HALF_LIFE_DAYS)
            anchor_ages.setdefault(e.product_id, age)

    anchor_products = {p.id: p for p in db.query(Product).filter(Product.id.in_(list(anchors)))} if anchors else {}

    factors: list[dict] = []
    if rec:
        factors.append({
            "label": "Điểm nền Random Forest",
            "detail": f"Xếp hạng #{rf_rank} trong tập ứng viên H&M của {user.username}",
            "contribution": round(rf_score, 4),
            "kind": "rf",
        })
    else:
        factors.append({
            "label": "Điểm nền Random Forest",
            "detail": "Sản phẩm ngoài top tính sẵn đêm qua (được đánh giá qua hành vi phiên / bán chạy)",
            "contribution": 0.0,
            "kind": "rf",
        })

    session_boost = 0.0
    for pid, w in sorted(anchors.items(), key=lambda x: abs(x[1]), reverse=True):
        anchor = anchor_products.get(pid)
        if not anchor or w <= 0:
            continue
        sim = _similarity(product, anchor)
        if sim > 0:
            contrib = BOOST_SCALE * w * sim
            session_boost += contrib
            rel = "Cùng mẫu (khác màu)" if sim >= 1.0 else "Cùng loại & nhóm" if sim >= 0.3 else "Cùng nhóm hàng"
            factors.append({
                "label": f"Session Rerank · {rel}",
                "detail": f"Tương tác với '{anchor.prod_name}' cách đây {anchor_ages.get(pid, 0.0):.1f} ngày (bán rã {HALF_LIFE_DAYS} ngày)",
                "contribution": round(contrib, 4),
                "kind": "session",
            })

    disliked_products = (
        db.query(Product)
        .join(Feedback, Feedback.product_id == Product.id)
        .filter(Feedback.user_id == user_id, Feedback.rank <= 2)
        .all()
    )
    penalty = sum(0.5 for d in disliked_products if product_code(d) and product_code(d) == product_code(product))
    if penalty > 0:
        factors.append({
            "label": "Phạt đánh giá thấp",
            "detail": "Người dùng từng đánh giá ≤ 2 sao mẫu cùng product_code",
            "contribution": round(-penalty, 4),
            "kind": "penalty",
        })

    tie = 0.0
    if rf_score == 0.0 and (product.sales_last_week or 0) > 0:
        max_pop = db.query(func.max(Product.sales_last_week)).filter(Product.is_active.is_(True)).scalar() or 1
        tie = 0.02 * (product.sales_last_week or 0) / max_pop
        factors.append({
            "label": "Điểm phá hòa độ bán chạy tuần",
            "detail": f"Áp dụng khi RF base = 0 ({int(product.sales_last_week or 0)} lượt bán tuần gần nhất)",
            "contribution": round(tie, 4),
            "kind": "session",
        })

    purchased = db.query(OrderItem.id).join(Order).filter(
        Order.user_id == user_id, OrderItem.product_id == product_id, Order.status != OrderStatus.CANCELLED
    ).first() is not None
    was_recommended = db.query(RecommendationImpression.id).filter(
        RecommendationImpression.user_id == user_id,
        RecommendationImpression.product_id == product_id,
    ).first() is not None

    return {
        "user": {"id": str(user.id), "username": user.username},
        "product": {
            "id": str(product.id),
            "name": product.prod_name,
            "product_code": product.product_code,
            "product_group_name": product.product_group_name,
            "product_type_name": product.product_type_name,
            "price": float(product.price),
            "sales_last_week": int(product.sales_last_week or 0),
            "image_url": product.image_url,
        },
        "rf_score": round(rf_score, 4),
        "rf_rank": rf_rank,
        "session_boost": round(session_boost, 4),
        "penalty": round(penalty, 4),
        "final_score": round(rf_score + session_boost - penalty + tie, 4),
        "purchased": purchased,
        "was_recommended": was_recommended,
        "factors": factors,
    }
