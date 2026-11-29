from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from dependencies.auth_deps import ensure_self_or_admin, get_current_user
from models.user_model import User
from services import online_eval_service, recommendation_service
from typing import List
from uuid import UUID
from schemas.recommendation_schema import UserRecommendationResponse

router = APIRouter(prefix="/predict", tags=["Recommendation"])

@router.get("/{user_id}", response_model=List[UserRecommendationResponse])
async def predict_user_recommendations(
    user_id: UUID,
    k: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Gợi ý Random Forest tính sẵn cho user, sắp xếp lại theo hành vi trong phiên.
    Chỉ chính người dùng (hoặc Admin) được lấy gợi ý của mình.
    Các món trả về được ghi lại để đo gợi ý trên đơn mua thật (services/online_eval_service.py).
    """
    ensure_self_or_admin(user_id, current_user)
    recs = await recommendation_service.get_recommendations_for_user(user_id, k, db)
    if current_user.id == user_id:          # Admin xem thay không tính là lượt hiển thị cho người mua
        online_eval_service.log_impressions(db, user_id, recs)
    return recs
