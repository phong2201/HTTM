from sqlalchemy.orm import Session
from fastapi import HTTPException
from uuid import UUID
from models.interaction_model import Interaction, InteractionType
import repositories.cart_repository as cart_repo

async def add_product_to_cart(user_id: UUID, product_id: UUID, request_quantity: int, db: Session):
    if request_quantity < 1:
        raise HTTPException(status_code=422, detail="Số lượng phải lớn hơn 0")

    product = cart_repo.check_product_exists(db, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Sản phẩm không tồn tại")
    if not product.is_active:
        raise HTTPException(status_code=422, detail=f"Sản phẩm {product.prod_name} đã ngừng bán")
    # Giỏ hàng không giữ hàng: chỉ kiểm tra tổng số lượng trong giỏ không vượt tồn kho.
    # Kho chỉ bị trừ khi đặt hàng (services/inventory_service.py).
    existing = cart_repo.check_product_in_cart(db, user_id, product_id)
    in_cart = existing.quantity if existing else 0
    if in_cart + request_quantity > product.quantity_in_stock:
        raise HTTPException(status_code=409, detail="Vượt quá số lượng còn trong kho")

    # thêm vào cart - ko commit
    cart_item = cart_repo.add_product_to_cart_no_commit(db, user_id, product_id, request_quantity)
    if not cart_item:
        db.rollback()
        raise HTTPException(status_code=500, detail="Thêm sản phẩm vào giỏ hàng thất bại")
    # ghi log interaction - ko commit 
    
    interaction = Interaction(
        user_id=user_id,
        product_id=product_id,
        interaction_type=InteractionType.ADDED_TO_CART)
    db.add(interaction)
    # Commit toàn bộ transaction 
    try:
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Lỗi hệ thống: không thể thêm vào giỏ hàng")

    return cart_item

async def get_user_cart(user_id: UUID, db: Session):
    return cart_repo.get_user_cart(db, user_id)

async def update_cart_quantity(user_id: UUID, product_id: UUID, quantity: int, db: Session):
    if quantity < 1:
        raise HTTPException(status_code=422, detail="Số lượng phải lớn hơn 0")
    product = cart_repo.check_product_exists(db, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Sản phẩm không tồn tại")
    if not product.is_active:
        raise HTTPException(status_code=422, detail=f"Sản phẩm {product.prod_name} đã ngừng bán")
    if quantity > product.quantity_in_stock:
        raise HTTPException(status_code=409, detail="Vượt quá số lượng còn trong kho")

    cart_item = cart_repo.update_cart_quantity(db, user_id, product_id, quantity)
    if not cart_item:
        raise HTTPException(status_code=404, detail="Sản phẩm không có trong giỏ hàng")
    return cart_item

async def remove_cart_item(user_id: UUID, product_id: UUID, db: Session):
    cart_item = cart_repo.check_product_in_cart(db, user_id, product_id)
    if not cart_item:
        raise HTTPException(status_code=404, detail="Sản phẩm không có trong giỏ hàng")
    db.delete(cart_item)
    db.add(Interaction(
        user_id=user_id,
        product_id=product_id,
        interaction_type=InteractionType.REMOVED_FROM_CART,
    ))
    db.commit()
    return {"message": "Đã xóa sản phẩm khỏi giỏ hàng"}
