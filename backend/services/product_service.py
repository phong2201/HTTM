from sqlalchemy import func
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
import repositories.product_repository as product_repo
from schemas.product_schema import ProductCreate, ProductUpdate
from uuid import UUID
from models.feedback_model import Feedback
from models.interaction_model import Interaction, InteractionType
from models.user_model import Role, User


def attach_product_ratings(db: Session, products: list) -> list:
    """Nạp rating_avg & review_count cho danh sách Product chỉ bằng 1 câu GROUP BY."""
    if not products:
        return products
    q = db.query(Feedback.product_id, func.avg(Feedback.rank), func.count(Feedback.id))
    # Tránh mệnh đề IN hàng chục nghìn tham số trên SQLite khi truy vấn danh mục lớn
    if len(products) <= 500:
        q = q.filter(Feedback.product_id.in_([p.id for p in products]))
    stats = {
        pid: (round(float(avg), 2) if avg is not None else None, int(cnt or 0))
        for pid, avg, cnt in q.group_by(Feedback.product_id).all()
    }
    for p in products:
        p.rating_avg, p.review_count = stats.get(p.id, (None, 0))
    return products


async def create_new_product(product_in: ProductCreate, db: Session):
    """Tạo sản phẩm mới"""
    return product_repo.create_product(db, product_in)

async def get_product_by_id(current_user: User, product_id: UUID, db: Session):
    product = product_repo.get_product_by_id(db, product_id)
    
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail=f"Sản phẩm với ID {product_id} không tồn tại"
        )
    if not product.is_active and current_user.role_id == Role.BUYER.value:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sản phẩm với ID {product_id} không tồn tại"
        )
    
    # Chỉ ghi nhận lượt xem cho Buyer để Admin/Data Scientist không làm nhiễu Live Track & Session Rerank
    if current_user.role_id == Role.BUYER.value:
        interaction = Interaction(
            user_id=current_user.id,
            product_id=product_id,
            interaction_type=InteractionType.VIEWED)
        db.add(interaction)
        db.commit()

    attach_product_ratings(db, [product])
    return product

async def list_products_logic(skip: int, limit: int, db: Session):
    products = product_repo.get_all_products(db, skip=skip, limit=limit)
    return attach_product_ratings(db, products)

async def update_product_logic(product_id: UUID, product_in: ProductUpdate, db: Session):
    product = product_repo.update_product(db, product_id, product_in)
    
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sản phẩm với ID {product_id} không tồn tại"
        )
    
    return product

async def update_product_quantity_logic(product_id: UUID, quantity: int, db: Session):
    """Cập nhật số lượng trong kho """
    if quantity < 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Số lượng không thể là số âm"
        )
    
    product = product_repo.update_product_quantity(db, product_id, quantity)
    
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sản phẩm với ID {product_id} không tồn tại"
        )
    
    return product

async def delete_product_logic(product_id: UUID, db: Session):
    product = product_repo.get_product_by_id(db, product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sản phẩm với ID {product_id} không tồn tại"
        )

    # Xóa mềm: giữ bản ghi vì order_items tham chiếu sản phẩm (ondelete=RESTRICT) và để lần nạp
    # catalog H&M sau không tạo lại sản phẩm Admin đã xóa. Sản phẩm ẩn không hiện ở danh sách, không mua được.
    product.is_active = False
    db.commit()
    return {"message": "Đã xóa sản phẩm"}
