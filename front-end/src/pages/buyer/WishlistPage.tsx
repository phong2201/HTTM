import { useEffect, useState } from 'react';
import { Container, PageHeader } from '@/components/common/Page';
import { EmptyState, EMPTY } from '@/components/common/EmptyState';
import { Notice } from '@/components/common/Notice';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { useLanguage } from '@/context/LanguageContext';
import { apiService } from '@/services/api';
import { toProduct, type Product } from '@/lib/product';
import { errorMessage } from '@/lib/format';

/** Màn 06 · Wishlist. Bấm ♥ lần nữa → removeWishlistItem và gỡ thẻ. */
export function WishlistPage() {
  const { tr } = useLanguage();
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiService.getWishlist()
      .then((data) => setItems(data.flatMap((item) => (item.product ? [toProduct(item.product)] : []))))
      .catch((err) => { setItems([]); setError(errorMessage(err, tr('Không tải được wishlist', 'Failed to load wishlist'))); });
  }, [tr]);

  const removeLocal = (product: Product) => setItems((prev) => prev?.filter((item) => item.id !== product.id) ?? null);

  return (
    <Container className="py-8">
      <PageHeader title="Wishlist" description={tr('Các sản phẩm bạn đã đánh dấu yêu thích', 'Products you have saved to your wishlist')} />
      {error && <Notice tone="destructive" className="mb-4">{error}</Notice>}
      {items === null ? (
        <p className="text-sm text-muted-foreground">{tr('Đang tải...', 'Loading...')}</p>
      ) : items.length === 0 ? (
        <EmptyState {...EMPTY.wishlist} />
      ) : (
        <ProductGrid>
          {items.map((product) => <ProductCard key={product.id} product={product} onUnliked={removeLocal} />)}
        </ProductGrid>
      )}
    </Container>
  );
}
