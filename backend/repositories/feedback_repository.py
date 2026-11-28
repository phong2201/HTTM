from uuid import UUID

from sqlalchemy.orm import Session, joinedload
from models.feedback_model import Feedback

def _clean_comment(comment: str | None) -> str | None:
    text = comment.strip() if isinstance(comment, str) else None
    return text or None


def create_or_update_feedback(db: Session, user_id: str, product_id: str, rank: int, comment: str | None = None):
    # Kiểm tra xem user đã feedback sản phẩm này chưa dựa trên ID dạng chuỗi
    cleaned = _clean_comment(comment)
    existing_feedback = db.query(Feedback).filter(
        Feedback.user_id == user_id, 
        Feedback.product_id == product_id
    ).first()

    if existing_feedback:
        existing_feedback.rank = rank
        if comment is not None:
            existing_feedback.comment = cleaned
        db.commit()
        db.refresh(existing_feedback)
        return existing_feedback

    # Tạo feedback mới với user_id và product_id là string
    new_feedback = Feedback(user_id=user_id, product_id=product_id, rank=rank, comment=cleaned)
    db.add(new_feedback)
    db.commit()
    db.refresh(new_feedback)
    return new_feedback


def get_feedback_by_user_and_product(db: Session, user_id: str, product_id: str):
    return db.query(Feedback).filter(
        Feedback.user_id == user_id, 
        Feedback.product_id == product_id
    ).first()


def get_feedbacks_by_user(db: Session, user_id: str):
    """Lấy danh sách tất cả đánh giá của một người dùng"""
    return db.query(Feedback).options(joinedload(Feedback.user)).filter(Feedback.user_id == user_id).all()


def get_feedbacks_by_product(db: Session, product_id: str):
    """Lấy danh sách tất cả đánh giá của một sản phẩm"""
    return db.query(Feedback).options(joinedload(Feedback.user)).filter(Feedback.product_id == product_id).all()


def update_feedback_rank(db: Session, user_id: UUID, product_id: UUID, new_rank: int, comment: str | None = None, update_comment: bool = False):
    feedback = db.query(Feedback).filter(
        Feedback.user_id == user_id, 
        Feedback.product_id == product_id
    ).first()
    
    if feedback:
        feedback.rank = new_rank
        if update_comment or comment is not None:
            feedback.comment = _clean_comment(comment)
        db.commit()
        db.refresh(feedback)
    return feedback


def delete_feedback(db: Session, user_id: UUID, product_id: UUID):
    feedback = db.query(Feedback).filter(
        Feedback.user_id == user_id, 
        Feedback.product_id == product_id
    ).first()
    
    if feedback:
        db.delete(feedback)
        db.commit()
        return True
    return False