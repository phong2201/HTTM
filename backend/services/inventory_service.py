"""Tồn kho: chỉ trừ khi đặt hàng, hoàn lại khi hủy đơn.

Giỏ hàng chỉ kiểm tra số lượng còn (không giữ hàng), nên thêm/bớt/xóa khỏi giỏ không làm đổi tồn kho.
Trừ kho bằng một câu UPDATE có điều kiện `quantity_in_stock >= n` để hai đơn đặt cùng lúc không làm kho âm.
"""
from uuid import UUID

from sqlalchemy.orm import Session

from models.product_model import Product


def reserve(db: Session, product_id: UUID, quantity: int) -> bool:
    """Trừ `quantity` khỏi kho nếu còn đủ. Trả False nếu không đủ hàng (không thay đổi gì). Không commit."""
    updated = (db.query(Product)
                 .filter(Product.id == product_id, Product.quantity_in_stock >= quantity)
                 .update({Product.quantity_in_stock: Product.quantity_in_stock - quantity},
                         synchronize_session="fetch"))
    return updated == 1


def release(db: Session, product_id: UUID, quantity: int) -> None:
    """Hoàn `quantity` vào kho (khi hủy đơn). Không commit."""
    (db.query(Product)
       .filter(Product.id == product_id)
       .update({Product.quantity_in_stock: Product.quantity_in_stock + quantity},
               synchronize_session="fetch"))
