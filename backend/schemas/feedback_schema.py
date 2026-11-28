from typing import Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field
from .base_schema import ICTBaseModel

class FeedbackCreate(BaseModel):
    product_id: UUID
    rank: int = Field(..., ge=1, le=5, description="Rank phải từ 1 đến 5")
    comment: Optional[str] = Field(None, max_length=1000)

class FeedbackResponse(ICTBaseModel):
    id: UUID
    user_id: UUID
    username: Optional[str] = None
    product_id: UUID
    rank: int
    comment: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class FeedbackUpdate(BaseModel):
    rank: int = Field(..., ge=1, le=5, description="Rank mới phải từ 1 đến 5")
    comment: Optional[str] = Field(None, max_length=1000)