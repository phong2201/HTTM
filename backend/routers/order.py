from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from uuid import UUID

from database import get_db
from dependencies.auth_deps import require_admin, require_buyer
from models.user_model import User
from models.cart_model import Cart
from models.order_model import Order, OrderItem, OrderStatus
from models.product_model import Product
from schemas.order_schema import OrderCreate, OrderResponse
from services import inventory_service

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    order_in: OrderCreate,
    current_user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key", max_length=128),
):
    clean_key = (idempotency_key or "").strip() or None
    if clean_key:
        existing = (
            db.query(Order)
            .options(joinedload(Order.user), joinedload(Order.items).joinedload(OrderItem.product))
            .filter(Order.user_id == current_user.id, Order.idempotency_key == clean_key)
            .first()
        )
        if existing:
            return existing

    if not order_in.items:
        raise HTTPException(status_code=422, detail="Đơn hàng cần ít nhất một sản phẩm")

    order_items: list[OrderItem] = []
    total_amount = 0.0

    for item in order_in.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Sản phẩm {item.product_id} không tồn tại")
        if not product.is_active:
            raise HTTPException(status_code=422, detail=f"Sản phẩm {product.prod_name} đã ngừng bán")
        if item.quantity < 1:
            raise HTTPException(status_code=422, detail="Số lượng phải lớn hơn 0")

        unit_price = product.price
        subtotal = unit_price * item.quantity
        total_amount += subtotal
        order_items.append(OrderItem(
            product_id=item.product_id,
            quantity=item.quantity,
            unit_price=unit_price,
            subtotal=subtotal,
        ))

    # Trừ kho khi đặt hàng; thiếu hàng ở bất kỳ món nào → hủy toàn bộ đơn, không trừ gì.
    needed: dict[UUID, int] = {}
    for oi in order_items:
        needed[oi.product_id] = needed.get(oi.product_id, 0) + oi.quantity
    for product_id, quantity in needed.items():
        if not inventory_service.reserve(db, product_id, quantity):
            db.rollback()
            name = db.query(Product.prod_name).filter(Product.id == product_id).scalar() or str(product_id)
            raise HTTPException(status_code=409, detail=f"Sản phẩm {name} không đủ số lượng trong kho")

    order = Order(
        user_id=current_user.id,
        total_amount=total_amount,
        note=order_in.note,
        idempotency_key=clean_key,
        status=OrderStatus.PENDING,
        items=order_items,
    )
    db.add(order)
    db.query(Cart).filter(Cart.user_id == current_user.id).delete()
    db.commit()
    db.refresh(order)
    return order


@router.get("/me", response_model=list[OrderResponse])
async def get_my_orders(
    current_user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    return (
        db.query(Order)
        .options(joinedload(Order.user), joinedload(Order.items).joinedload(OrderItem.product))
        .filter(Order.user_id == current_user.id)
        .order_by(Order.order_date.desc())
        .all()
    )


@router.get("", response_model=list[OrderResponse])
async def get_all_orders(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return (
        db.query(Order)
        .options(joinedload(Order.user), joinedload(Order.items).joinedload(OrderItem.product))
        .order_by(Order.order_date.desc())
        .limit(100)
        .all()
    )


@router.patch("/{order_id}/status", response_model=OrderResponse)
async def update_order_status(
    order_id: UUID,
    status_value: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng")
    try:
        new_status = OrderStatus(status_value)
    except ValueError:
        raise HTTPException(status_code=422, detail="Trạng thái đơn hàng không hợp lệ")

    old_status = order.status
    if old_status == OrderStatus.COMPLETED and new_status != OrderStatus.COMPLETED:
        raise HTTPException(status_code=409, detail="Đơn hàng đã hoàn tất không thể đổi trạng thái")
    if new_status == OrderStatus.CANCELLED and old_status != OrderStatus.CANCELLED:
        # Hủy đơn → hoàn hàng vào kho
        for item in order.items:
            inventory_service.release(db, item.product_id, item.quantity)
    elif old_status == OrderStatus.CANCELLED and new_status != OrderStatus.CANCELLED:
        # Mở lại đơn đã hủy → kiểm tra sản phẩm còn bán và trừ kho lại
        for item in order.items:
            if not item.product or not item.product.is_active:
                db.rollback()
                raise HTTPException(status_code=422, detail="Không thể mở lại đơn vì có sản phẩm đã ngừng bán")
            if not inventory_service.reserve(db, item.product_id, item.quantity):
                db.rollback()
                raise HTTPException(status_code=409, detail="Không đủ hàng trong kho để mở lại đơn đã hủy")
    order.status = new_status
    db.commit()
    return (
        db.query(Order)
        .options(joinedload(Order.user), joinedload(Order.items).joinedload(OrderItem.product))
        .filter(Order.id == order.id)
        .first()
    )
