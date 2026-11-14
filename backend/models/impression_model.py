from sqlalchemy import Column, ForeignKey, Integer, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID

from database import Base


class RecommendationImpression(Base):
    """Một món được trả về cho người mua qua /predict (để đo gợi ý trên đơn mua thật của web)."""
    __tablename__ = "recommendation_impressions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(PG_UUID(as_uuid=True), ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    rank = Column(Integer, nullable=False)
    version_id = Column(PG_UUID(as_uuid=True), ForeignKey("model_versions.id"), nullable=True)
    shown_at = Column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False, index=True)
