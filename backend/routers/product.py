from fastapi import APIRouter, Depends, status, Query, HTTPException
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from models import User
from models.product_model import Product
from services.hm_pipeline_service import pipeline
from database import get_db
from schemas.product_schema import (
    ProductCatalogResponse,
    ProductCreate,
    ProductFacetsResponse,
    ProductQuantityUpdate,
    ProductResponse,
    ProductUpdate,
)
from schemas.base_schema import IMessageResponse
from dependencies.auth_deps import get_current_user, require_admin
from services import product_service
from typing import List, Literal, Optional
from uuid import UUID

router = APIRouter()
@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(
    product_in: ProductCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)):
    return await product_service.create_new_product(product_in, db)

@router.get("/", response_model=List[ProductResponse])
async def get_all_products(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=20000),
    db: Session = Depends(get_db)
):
    return await product_service.list_products_logic(skip, limit, db)


@router.get("/catalog", response_model=ProductCatalogResponse)
async def search_catalog(
    q: Optional[str] = Query(None, max_length=120),
    index_group: Optional[str] = Query(None, max_length=120),
    product_group: Optional[str] = Query(None, max_length=120),
    colour: Optional[str] = Query(None, max_length=120),
    sort: Literal["bestseller", "price_asc", "price_desc", "newest"] = Query("bestseller"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Tìm kiếm, lọc, sắp xếp và phân trang trực tiếp trên SQL — chỉ trả đúng số món của trang hiện tại."""
    query = db.query(Product).filter(Product.is_active.is_(True))
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Product.prod_name.ilike(like),
                Product.article_id.ilike(like),
                Product.product_type_name.ilike(like),
                Product.index_group_name.ilike(like),
            )
        )
    if index_group and index_group.strip():
        query = query.filter(func.lower(Product.index_group_name) == index_group.strip().lower())
    if product_group and product_group.strip():
        query = query.filter(func.lower(Product.product_group_name) == product_group.strip().lower())
    if colour and colour.strip():
        query = query.filter(func.lower(Product.colour_group_name) == colour.strip().lower())

    total = query.count()
    if sort == "price_asc":
        query = query.order_by(Product.price.asc(), Product.id.asc())
    elif sort == "price_desc":
        query = query.order_by(Product.price.desc(), Product.id.asc())
    elif sort == "newest":
        query = query.order_by(Product.created_at.desc(), Product.id.asc())
    else:
        query = query.order_by(Product.sales_last_week.desc(), Product.id.asc())

    offset = (page - 1) * page_size
    items = query.offset(offset).limit(page_size).all()
    product_service.attach_product_ratings(db, items)
    return ProductCatalogResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/facets", response_model=ProductFacetsResponse)
async def get_catalog_facets(db: Session = Depends(get_db)):
    """Trả danh sách giá trị bộ lọc và ảnh bìa từng danh mục (nhẹ ~2 KB thay vì tải toàn bộ 12k sản phẩm)."""
    active = Product.is_active.is_(True)
    total = db.query(func.count(Product.id)).filter(active).scalar() or 0
    index_groups = sorted(
        v for (v,) in db.query(Product.index_group_name).filter(active, Product.index_group_name.isnot(None)).distinct().all()
        if v
    )
    product_groups = sorted(
        v for (v,) in db.query(Product.product_group_name).filter(active, Product.product_group_name.isnot(None)).distinct().all()
        if v
    )
    colours = sorted(
        v for (v,) in db.query(Product.colour_group_name).filter(active, Product.colour_group_name.isnot(None)).distinct().all()
        if v
    )
    category_covers: dict[str, str] = {}
    for group in index_groups:
        row = (
            db.query(Product.image_url)
            .filter(active, Product.index_group_name == group, Product.image_url.isnot(None))
            .order_by(Product.sales_last_week.desc())
            .first()
        )
        if row and row[0]:
            category_covers[group] = row[0]
    return ProductFacetsResponse(
        index_groups=index_groups,
        product_groups=product_groups,
        colours=colours,
        category_covers=category_covers,
        total=total,
    )

@router.get("/best-sellers", response_model=List[ProductResponse])
async def get_best_sellers(
    limit: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Bán chạy tuần gần nhất theo run pipeline H&M đang dùng. Chưa có run → 404."""
    ids = pipeline.bestseller_ids(limit)
    if not ids:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chưa có dữ liệu bán chạy — cần chạy pipeline H&M")
    products = {p.id: p for p in db.query(Product).filter(Product.id.in_(ids), Product.is_active.is_(True))}
    ordered = [products[i] for i in ids if i in products]
    return product_service.attach_product_ratings(db, ordered)

@router.get("/{product_id}", response_model=ProductResponse)
async def get_product_by_id(
    product_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    return await product_service.get_product_by_id(current_user, product_id, db)

@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: UUID,
    product_in: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return await product_service.update_product_logic(product_id, product_in, db)

@router.patch("/{product_id}/quantity", response_model=ProductResponse)
async def update_product_quantity(
    product_id: UUID,
    quantity_in: ProductQuantityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return await product_service.update_product_quantity_logic(product_id, quantity_in.quantity_in_stock, db)

@router.delete("/{product_id}", response_model=IMessageResponse)
async def delete_product(
    product_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return await product_service.delete_product_logic(product_id, db)
