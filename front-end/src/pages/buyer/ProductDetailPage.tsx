import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Heart, MessageSquare, ShoppingCart } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { cn } from '@/app/components/ui/utils';
import { Container, Panel, PanelTitle } from '@/components/common/Page';
import { NativeSelect, TextArea } from '@/components/common/Field';
import { Notice } from '@/components/common/Notice';
import { ProductImage } from '@/components/common/ProductImage';
import { Stars } from '@/components/common/Stars';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useShop } from '@/context/ShopContext';
import { ROLE, roleOf } from '@/config/roles';
import { apiService, type FeedbackResponse } from '@/services/api';
import { toProduct, type Product } from '@/lib/product';
import { errorMessage, formatDateTime, formatNumber, formatPrice, MISSING, PRICE_NOTE, shortId } from '@/lib/format';

/** Màn 05 · Chi tiết sản phẩm. */
export function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToCart, isWishlisted, toggleWishlist } = useShop();
  const { tr } = useLanguage();
  const [product, setProduct] = useState<Product | null>(null);
  const [feedbacks, setFeedbacks] = useState<FeedbackResponse[]>([]);
  const [rank, setRank] = useState(5);
  const [comment, setComment] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState<{ tone: 'success' | 'destructive'; text: string } | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'destructive'; text: string } | null>(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setProduct(null);
    setLoadError('');
    setRank(5);
    setComment('');
    setFeedbackNotice(null);
    apiService.getProductById(id)
      .then((p) => active && setProduct(toProduct(p)))
      .catch((err) => active && setLoadError(errorMessage(err, tr('Không tải được sản phẩm', 'Failed to load product'))));
    apiService.getFeedbacksByProduct(id)
      .then((list) => {
        if (!active) return;
        setFeedbacks(list);
        const mine = user?.id ? list.find((f) => f.user_id === user.id) : undefined;
        if (mine) {
          setRank(mine.rank);
          setComment(mine.comment ?? '');
        }
      })
      .catch(() => active && setFeedbacks([]));
    return () => {
      active = false;
    };
  }, [id, user?.id, tr]);

  if (loadError) {
    return (
      <Container className="py-8">
        <Notice tone="destructive">{tr('Không kết nối được API sản phẩm', 'Cannot connect to products API')}: {loadError}</Notice>
      </Container>
    );
  }
  if (!product) return <Container className="py-8 text-muted-foreground">{tr('Đang tải sản phẩm...', 'Loading product...')}</Container>;

  const canBuy = roleOf(user?.role_id) !== ROLE.DATA_SCIENTIST;
  const liked = canBuy && isWishlisted(product.id);
  const outOfStock = product.quantityInStock != null && product.quantityInStock <= 0;
  const avgRating = feedbacks.length ? feedbacks.reduce((sum, f) => sum + f.rank, 0) / feedbacks.length : null;
  const myFeedback = user?.id ? feedbacks.find((f) => f.user_id === user.id) : undefined;

  const handleWishlist = async () => {
    const nowLiked = await toggleWishlist(product);
    if (nowLiked !== liked) {
      setNotice({
        tone: 'success',
        text: nowLiked ? tr('Đã thêm vào Wishlist', 'Added to Wishlist') : tr('Đã bỏ khỏi Wishlist', 'Removed from Wishlist'),
      });
    }
  };

  const submitFeedback = async () => {
    if (!user?.id) return setFeedbackNotice({ tone: 'destructive', text: tr('Cần đăng nhập để đánh giá sản phẩm', 'Please sign in to submit a rating') });
    setFeedbackNotice(null);
    try {
      const saved = myFeedback
        ? await apiService.updateFeedback(user.id, product.id, rank, comment)
        : await apiService.createFeedback(user.id, product.id, rank, comment);
      setFeedbacks((prev) => [saved, ...prev.filter((f) => f.user_id !== user.id)]);
      setFeedbackNotice({ tone: 'success', text: myFeedback ? tr('Đã cập nhật đánh giá', 'Rating updated') : tr('Đã lưu đánh giá', 'Rating submitted') });
    } catch (err) {
      setFeedbackNotice({ tone: 'destructive', text: errorMessage(err, tr('Không gửi được đánh giá', 'Failed to submit rating')) });
    }
  };

  const info = [
    { label: tr('Màu', 'Colour'), value: product.colour },
    { label: tr('Loại', 'Type'), value: product.productType },
    { label: tr('Nhóm', 'Group'), value: product.productGroup },
    { label: tr('Họa tiết', 'Pattern'), value: product.pattern },
  ];

  const priceNote = tr(PRICE_NOTE, 'Estimated VND price converted from normalized H&M dataset price');

  return (
    <Container className="py-8">
      <div className="grid gap-10 lg:grid-cols-[592px_1fr]">
        <div className="rounded-[10px] bg-card p-4 shadow-card">
          <ProductImage src={product.image} alt={product.name} className="aspect-square w-full rounded-lg" iconSize={64} />
        </div>

        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">{product.indexGroup || MISSING} / {product.productType}</p>
          <h1 className="text-[34px] font-black leading-tight tracking-tight">{product.name}</h1>
          <div className="flex items-center gap-2">
            <Stars value={avgRating} size={18} />
            <span className="text-sm text-muted-foreground">
              {avgRating?.toFixed(1) ?? MISSING} ({feedbacks.length} {tr('đánh giá', feedbacks.length === 1 ? 'review' : 'reviews')})
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-[34px] font-black text-primary">{formatPrice(product.price)}</span>
            <span className="text-sm text-muted-foreground" title={priceNote}>
              {tr('giá quy đổi ước lượng', 'estimated converted price')}
            </span>
            {product.quantityInStock != null && (
              <Badge variant={outOfStock ? 'danger' : 'success'}>
                {outOfStock
                  ? tr('Hết hàng', 'Out of stock')
                  : tr(`Còn ${formatNumber(product.quantityInStock)} sản phẩm`, `${formatNumber(product.quantityInStock)} in stock`)}
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {info.map(({ label, value }) => (
              <div key={label} className="rounded-lg border border-border bg-card px-4 py-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="font-semibold">{value || MISSING}</p>
              </div>
            ))}
          </div>
          <p className="leading-7 text-foreground/80">{product.description || tr('Chưa có mô tả.', 'No description available.')}</p>
          {canBuy ? (
            <div className="flex flex-wrap gap-3">
              <Button size="lg" onClick={() => addToCart(product)} disabled={outOfStock}>
                <ShoppingCart /> {outOfStock ? tr('Hết hàng', 'Out of stock') : tr('Thêm vào giỏ', 'Add to cart')}
              </Button>
              <Button size="lg" variant="outlineRed" onClick={handleWishlist} className={cn(liked && 'bg-accent')}>
                <Heart className={cn(liked && 'fill-primary')} /> {tr('Yêu thích', 'Wishlist')}
              </Button>
            </div>
          ) : (
            <Badge variant="neutral">{tr('Chế độ xem catalog (Data Scientist)', 'Catalogue view mode (Data Scientist)')}</Badge>
          )}
          {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        </div>
      </div>

      <Panel className="mt-10">
        <PanelTitle icon={MessageSquare}>{tr('Đánh giá sản phẩm', 'Product ratings & reviews')}</PanelTitle>
        {canBuy && (
          <div className="mb-6 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <NativeSelect value={rank} onChange={(e) => setRank(Number(e.target.value))} className="w-32">
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>{value} {tr('sao', value === 1 ? 'star' : 'stars')}</option>
                ))}
              </NativeSelect>
              <Button onClick={submitFeedback}>
                {myFeedback ? tr('Cập nhật đánh giá', 'Update rating') : tr('Gửi đánh giá', 'Submit rating')}
              </Button>
            </div>
            <TextArea
              rows={3}
              placeholder={tr('Nhập nhận xét của bạn về sản phẩm (không bắt buộc)', 'Write your comment about this product (optional)')}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            {feedbackNotice && <Notice tone={feedbackNotice.tone}>{feedbackNotice.text}</Notice>}
          </div>
        )}
        {feedbacks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr('Chưa có đánh giá.', 'No reviews yet.')}</p>
        ) : (
          <div className="divide-y divide-border">
            {feedbacks.map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Stars value={f.rank} />
                    <span className="text-sm font-semibold text-foreground">{f.username || shortId(f.user_id)}</span>
                  </div>
                  {f.comment && <p className="mt-1.5 text-sm leading-6 text-foreground/85">{f.comment}</p>}
                </div>
                <span className="shrink-0 text-xs text-faint">{formatDateTime(f.updated_at || f.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </Container>
  );
}
