from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from models.order_model import Order, OrderStatus
from models.user_model import User
from database import get_db
from dependencies.auth_deps import require_admin, get_current_user
from schemas.user_schema import UserResponse
from schemas.base_schema import IMessageResponse
from services import inventory_service
from uuid import UUID
router = APIRouter()


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("", response_model=list[UserResponse])
async def list_users(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return db.query(User).order_by(User.created_at.desc()).limit(100).all()


@router.delete("/{user_id}", response_model=IMessageResponse)
async def delete_user(
    user_id: UUID,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if current_user.id == user_id:
        raise HTTPException(status_code=400, detail="Không thể xóa chính tài khoản đang đăng nhập")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    # Hoàn tồn kho cho các đơn hàng đang mở (PENDING/DELIVERING) trước khi xóa tài khoản
    open_orders = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.user_id == user_id, Order.status.in_([OrderStatus.PENDING, OrderStatus.DELIVERING]))
        .all()
    )
    for order in open_orders:
        for item in order.items:
            inventory_service.release(db, item.product_id, item.quantity)

    db.delete(user)
    db.commit()
    return {"message": "Đã xóa người dùng"}
