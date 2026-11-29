from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID
from datetime import datetime
from .base_schema import ICTBaseModel

class ProductBase(BaseModel):
    """Cột theo articles.csv của H&M. price là VND (quy đổi ước lượng)."""
    article_id: Optional[str] = None
    product_code: Optional[str] = None
    prod_name: str = Field(..., min_length=1)
    product_type_name: Optional[str] = None
    product_group_name: Optional[str] = None
    colour_group_name: Optional[str] = None
    graphical_appearance_name: Optional[str] = None
    index_group_name: Optional[str] = None
    detail_desc: Optional[str] = None
    price: float = Field(..., ge=0, allow_inf_nan=False)
    image_url: Optional[str] = None
    sales_last_week: int = Field(0, ge=0)
    quantity_in_stock: int = Field(0, ge=0)
    is_active: bool = True

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    """Cập nhật sản phẩm - tất cả field optional"""
    article_id: Optional[str] = None
    product_code: Optional[str] = None
    prod_name: Optional[str] = Field(None, min_length=1)
    product_type_name: Optional[str] = None
    product_group_name: Optional[str] = None
    colour_group_name: Optional[str] = None
    graphical_appearance_name: Optional[str] = None
    index_group_name: Optional[str] = None
    detail_desc: Optional[str] = None
    price: Optional[float] = Field(None, ge=0, allow_inf_nan=False)
    image_url: Optional[str] = None
    quantity_in_stock: Optional[int] = Field(None, ge=0)
    is_active: Optional[bool] = None

class ProductQuantityUpdate(BaseModel):
    """Cập nhật số lượng trong kho"""
    quantity_in_stock: int

class ProductResponse(ICTBaseModel, ProductBase):
    id: UUID
    rating_avg: Optional[float] = None
    review_count: int = 0
    created_at: datetime
    updated_at: datetime


class ProductCatalogResponse(BaseModel):
    items: list[ProductResponse]
    total: int
    page: int
    page_size: int


class ProductFacetsResponse(BaseModel):
    index_groups: list[str]
    product_groups: list[str]
    colours: list[str]
    category_covers: dict[str, str]
    total: int
