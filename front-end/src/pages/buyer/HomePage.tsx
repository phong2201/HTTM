import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Sparkles, Star, Truck, UserCheck, Zap } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { Container, SectionHeader } from '@/components/common/Page';
import { EmptyState, EMPTY } from '@/components/common/EmptyState';
import { ProductImage } from '@/components/common/ProductImage';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useShop } from '@/context/ShopContext';
import { apiService, type BackendProduct } from '@/services/api';
import { INDEX_GROUPS, toProduct, type Product, type RankedProduct } from '@/lib/product';

// Top-12 — khớp với bài toán MAP@12 mà mô hình được đánh giá (pipeline xuất tối đa 50 gợi ý/khách)
const RECOMMENDATION_COUNT = 12;

/** Màn 03 · Trang chủ. */
export function HomePage() {
  const { user } = useAuth();
  const { products, facets, productsLoading } = useShop();
  const { tr } = useLanguage();
  const [bestSellers, setBestSellers] = useState<Product[] | null>(null);
  const [recommended, setRecommended] = useState<RankedProduct[] | null>(null);

  const features = [
    { icon: Truck, title: tr('Giao hàng nhanh', 'Fast delivery'), description: tr('Miễn phí vận chuyển mọi đơn', 'Free shipping on all orders') },
    { icon: Star, title: tr('Sản phẩm chọn lọc', 'Curated catalogue'), description: tr('Danh mục từ dữ liệu H&M', 'Real H&M fashion dataset') },
    { icon: Clock, title: tr('Cập nhật mỗi ngày', 'Daily refresh'), description: tr('Gợi ý được tính lại lúc 02:00', 'Recommendations retrained at 02:00') },
    { icon: UserCheck, title: tr('Gợi ý cá nhân', 'Personalized picks'), description: tr('Random Forest xếp hạng theo lịch sử mua', 'Random Forest ranked from purchase history') },
  ];

  useEffect(() => {
    apiService.getBestSellers(5)
      .then((items) => setBestSellers(items.map(toProduct)))
      .catch(() => setBestSellers([]));
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    apiService.getRecommendations(user.id, RECOMMENDATION_COUNT)
      .then((items) => setRecommended(items
        .filter((item): item is typeof item & { product_details: BackendProduct } => Boolean(item.product_details))
        .map((item) => ({ ...toProduct(item.product_details), rank: item.rank, score: item.score }))))
      .catch(() => setRecommended([]));
  }, [user?.id]);

  const newest = useMemo(
    () => [...products].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).slice(0, 4),
    [products],
  );
  const hasBestSellerApi = Boolean(bestSellers?.length);
  const bestSellerList = hasBestSellerApi ? bestSellers! : newest.slice(0, 5);
  const coldStart = recommended !== null && recommended.length === 0;

  const categoryCover = (group: string) => {
    const covers = facets?.category_covers;
    if (covers) {
      const exact = covers[group];
      if (exact) return exact;
      const key = Object.keys(covers).find((k) => k.toLowerCase() === group.toLowerCase());
      if (key) return covers[key];
    }
    return products.find((p) => p.indexGroup?.toLowerCase() === group.toLowerCase())?.image;
  };

  return (
    <div className="space-y-12 pb-8">
      {/* 1 · Hero sống động */}
      <section
        className="relative min-h-[410px] overflow-hidden py-12"
        style={{ background: 'linear-gradient(105deg, #E8112D 0%, #FF4B2B 55%, #FF7A3D 100%)' }}
      >
        <div className="pointer-events-none absolute -right-20 -top-24 size-[420px] rounded-full bg-white opacity-[0.14] animate-float-slow" />
        <div className="pointer-events-none absolute -bottom-32 right-40 size-[300px] rounded-full bg-white opacity-[0.12] animate-float-slow" />
        <div className="pointer-events-none absolute right-20 top-1/2 hidden size-64 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/15 p-5 shadow-2xl backdrop-blur-md lg:flex">
          <img
            src="/images/hub-mascot.png"
            alt="HUB Mascot"
            className="h-full w-full object-contain drop-shadow-lg animate-float-slow"
          />
        </div>

        <Container className="relative flex h-full items-center">
          <div className="max-w-xl text-white">
            <h1 className="text-4xl font-black leading-tight tracking-tight md:text-[52px]">
              {tr('Thời trang gợi ý cho bạn', 'Fashion recommended for you')}
            </h1>
            <p className="mb-8 mt-4 text-lg leading-relaxed text-white/90">
              {tr(
                'Khám phá sản phẩm được chọn riêng từ lịch sử mua sắm và tương tác tức thời của bạn',
                'Discover styles curated from your purchase history and real-time in-session interactions',
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="white" size="lg" asChild className="shadow-lg transition-transform hover:-translate-y-0.5">
                <Link to="/products">
                  {tr('Khám phá ngay', 'Explore now')} <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* 2 · Tính năng */}
      <Container>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="group flex items-center gap-3.5 rounded-xl border border-border/80 bg-card p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
                <Icon className="size-6" />
              </span>
              <div>
                <h3 className="font-bold tracking-tight">{title}</h3>
                <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>

      {/* 3 · Danh mục nổi bật */}
      <Container>
        <SectionHeader title={tr('Danh mục nổi bật', 'Featured categories')} viewAllTo="/products" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {INDEX_GROUPS.map((group) => (
            <Link
              key={group}
              to={`/products?index_group=${encodeURIComponent(group)}`}
              className="group relative overflow-hidden rounded-xl border border-border/80 bg-card shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="relative aspect-square w-full overflow-hidden">
                <ProductImage
                  src={categoryCover(group)}
                  alt={group}
                  className="size-full transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between text-white">
                  <p className="font-bold tracking-tight drop-shadow-xs">{group}</p>
                  <span className="flex size-7 items-center justify-center rounded-full bg-white/20 backdrop-blur-xs transition-transform group-hover:translate-x-0.5 group-hover:bg-primary">
                    <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Container>

      {/* 4 · Bán chạy tuần này */}
      <section className="border-y border-border/60 bg-accent/75 py-12">
        <Container>
          <SectionHeader
            title={tr('Bán chạy tuần này', 'Weekly bestsellers')}
            icon={Zap}
            viewAllTo="/products"
            description={
              bestSellers && !hasBestSellerApi
                ? tr('Chưa có dữ liệu bán chạy tuần — đang hiển thị sản phẩm mới nhất', 'No weekly sales data yet — showing newest arrivals')
                : tr('Top sản phẩm được đặt mua nhiều nhất trong 7 ngày qua', 'Most purchased articles over the past 7 days')
            }
          />
          <HomeGrid products={bestSellerList} loading={productsLoading || bestSellers === null} columns={5} />
        </Container>
      </section>

      {/* 5 · Gợi ý dành cho bạn */}
      <section id="recommended-for-you" className="scroll-mt-20 py-12" style={{ background: 'linear-gradient(105deg, #FFE8EC 0%, #FFF5EB 100%)' }}>
        <Container>
          <SectionHeader
            title={tr('Gợi ý dành cho bạn', 'Recommended for you')}
            icon={Sparkles}
            description={
              coldStart
                ? tr(EMPTY.coldStart.description, EMPTY.coldStart.descriptionEn)
                : tr(
                    'Dựa trên sở thích, lịch sử mua hàng và tương tác phiên của bạn · Random Forest xếp hạng',
                    'Personalized from your purchase history and live session activity · Ranked by Random Forest',
                  )
            }
          />
          {coldStart ? (
            <HomeGrid products={bestSellerList} loading={productsLoading} columns={5} />
          ) : (
            <ProductGrid columns={4}>
              {(recommended ?? []).map((product) => (
                <ProductCard key={product.id} product={product} rank={{ rank: product.rank, score: product.score }} />
              ))}
            </ProductGrid>
          )}
        </Container>
      </section>

      {/* 6 · Sản phẩm mới */}
      <Container>
        <SectionHeader
          title={tr('Sản phẩm mới', 'New arrivals')}
          viewAllTo="/products?sort=newest"
          description={tr('Cập nhật mới nhất trong danh mục H&M', 'Latest additions from the H&M catalogue')}
        />
        <HomeGrid products={newest} loading={productsLoading} columns={4} />
      </Container>
    </div>
  );
}

function HomeGrid({ products, loading, columns }: { products: Product[]; loading: boolean; columns: 4 | 5 }) {
  if (loading) {
    return (
      <ProductGrid columns={columns}>
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="overflow-hidden rounded-xl border border-border/70 bg-card p-3 shadow-card">
            <div className="aspect-square w-full rounded-lg animate-shimmer" />
            <div className="mt-3 h-3 w-1/2 rounded animate-shimmer" />
            <div className="mt-2 h-4 w-5/6 rounded animate-shimmer" />
            <div className="mt-4 h-6 w-1/3 rounded animate-shimmer" />
            <div className="mt-3 h-9 w-full rounded-lg animate-shimmer" />
          </div>
        ))}
      </ProductGrid>
    );
  }
  if (products.length === 0) return <EmptyState {...EMPTY.products} />;
  return (
    <ProductGrid columns={columns}>
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </ProductGrid>
  );
}
