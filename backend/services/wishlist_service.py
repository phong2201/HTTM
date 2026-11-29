from fastapi import HTTPException
from sqlalchemy.orm import Session
from uuid import UUID
from models.interaction_model import Interaction, InteractionType
from models.wishlist_model import Wishlist
import repositories.wishlist_repository as wishlist_repo

async def add_product_to_wishlist(user_id: UUID, product_id: UUID, db: Session):
    product = wishlist_repo.check_product_exists(db, product_id)
    if not product:
        return None
    if not product.is_active:
        raise HTTPException(status_code=422, detail=f"Sản phẩm {product.prod_name} đã ngừng bán")

    existing = wishlist_repo.check_product_in_wishlist(db, user_id, product_id)
    if existing:
        # Đã có sẵn trong wishlist → không ghi trùng Interaction
        return existing

    wishlist_item = Wishlist(user_id=user_id, product_id=product_id)
    db.add(wishlist_item)
    db.add(Interaction(
        user_id=user_id,
        product_id=product_id,
        interaction_type=InteractionType.ADDED_TO_WISHLIST,
    ))
    db.commit()
    db.refresh(wishlist_item)
    return wishlist_item

async def remove_product_from_wishlist_logic(user_id: UUID, product_id: UUID, db: Session):
    wishlist_item = wishlist_repo.check_product_in_wishlist(db, user_id, product_id)
    if not wishlist_item:
        return None

    db.delete(wishlist_item)
    db.add(Interaction(
        user_id=user_id,
        product_id=product_id,
        interaction_type=InteractionType.REMOVED_FROM_WISHLIST,
    ))
    db.commit()
    return True

async def get_user_wishlist(user_id: UUID, db: Session):
    return wishlist_repo.get_user_wishlist(db, user_id)
