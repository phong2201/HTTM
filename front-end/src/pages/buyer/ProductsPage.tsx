import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { cn } from '@/app/components/ui/utils';
import { Container, PageHeader } from '@/components/common/Page';
import { EmptyState, EMPTY } from '@/components/common/EmptyState';
import { NativeSelect, controlClass } from '@/components/common/Field';
import { Notice } from '@/components/common/Notice';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { useLanguage } from '@/context/LanguageContext';
import { useShop } from '@/context/ShopContext';
import { apiService } from '@/services/api';
import { INDEX_GROUPS, toProduct, type Product } from '@/lib/product';
import { errorMessage } from '@/lib/format';

const PAGE_SIZE = 20;

const SORTS = {
  bestseller: { vi: 'Bán chạy tuần', en: 'Weekly bestsellers' },
  price_asc: { vi: 'Giá tăng', en: 'Price: Low to High' },
  price_desc: { vi: 'Giá giảm', en: 'Price: High to Low' },
  newest: { vi: 'Mới nhất', en: 'Newest' },
} as const;
type SortKey = keyof typeof SORTS;

const FILTERS = [
  { key: 'index_group', vi: 'Danh mục', en: 'Category' },
  { key: 'product_group', vi: 'Nhóm sản phẩm', en: 'Product group' },
  { key: 'colour', vi: 'Màu sắc', en: 'Colour' },
] as const;
type FilterKey = 'q' | (typeof FILTERS)[number]['key'];

/** Màn 04 · Sản phẩm (tìm kiếm, lọc & phân trang trực tiếp từ SQL). */
export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const { facets } = useShop();
  const { lang, tr } = useLanguage();
  const [visible, setVisible] = useState<Product[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState('');

  const applied = {
    q: params.get('q') ?? '',
    index_group: params.get('index_group') ?? '',
    product_group: params.get('product_group') ?? '',
    colour: params.get('colour') ?? '',
  };
  const sort = (params.get('sort') as SortKey) in SORTS ? (params.get('sort') as SortKey) : 'bestseller';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [draft, setDraft] = useState(applied);
  const queryKey = [applied.q, applied.index_group, applied.product_group, applied.colour, sort, page].join('|');

  useEffect(() => {
    let active = true;
    setDraft(applied);
    setVisible(null);
    apiService.getCatalogPage({
      q: applied.q,
      index_group: applied.index_group,
      product_group: applied.product_group,
      colour: applied.colour,
      sort,
      page,
      page_size: PAGE_SIZE,
    })
      .then((res) => {
        if (!active) return;
        setVisible(res.items.map(toProduct));
        setTotal(res.total);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setVisible([]);
        setTotal(0);
        setError(errorMessage(err, tr('Không tải được sản phẩm', 'Failed to load products')));
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  const options = useMemo(() => ({
    index_group: (facets?.index_groups ?? []).concat(INDEX_GROUPS).filter((v, i, all) => all.indexOf(v) === i),
    product_group: facets?.product_groups ?? [],
    colour: facets?.colours ?? [],
  }), [facets]);

  const pageCount = Math.max(1, Math.ceil((total ?? 0) / PAGE_SIZE));

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const applyFilters = (event: FormEvent) => {
    event.preventDefault();
    update({ ...draft, sort: sort === 'bestseller' ? '' : sort });
  };

  const chips = (['q', ...FILTERS.map((f) => f.key)] as FilterKey[])
    .filter((key) => applied[key])
    .map((key) => ({ key, label: key === 'q' ? `“${applied.q}”` : applied[key] }));

  return (
    <Container className="py-8">
      <PageHeader
        title={tr('Tất cả sản phẩm', 'All Products')}
        description={`${total !== null ? total : '—'} ${tr('sản phẩm thời trang', 'fashion articles')}`}
      />

      <form onSubmit={applyFilters} className="mb-3 grid gap-3 rounded-[10px] bg-card p-4 shadow-card md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder={tr('Tìm kiếm', 'Search')} className={cn(controlClass, 'pl-9 placeholder:text-faint')} />
        </div>
        {FILTERS.map(({ key, vi, en }) => {
          const label = lang === 'en' ? en : vi;
          return (
            <NativeSelect key={key} aria-label={label} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}>
              <option value="">{label}</option>
              {options[key].map((value) => <option key={value} value={value}>{value}</option>)}
            </NativeSelect>
          );
        })}
        <NativeSelect aria-label={tr('Sắp xếp', 'Sort')} value={sort} onChange={(e) => update({ sort: e.target.value === 'bestseller' ? '' : e.target.value })}>
          {Object.entries(SORTS).map(([key, labels]) => <option key={key} value={key}>{labels[lang]}</option>)}
        </NativeSelect>
        <Button type="submit">{tr('Lọc', 'Filter')}</Button>
      </form>

      {chips.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {chips.map(({ key, label }) => (
            <button key={key} onClick={() => update({ [key]: '' })} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[13px] font-semibold text-primary hover:bg-accent/70">
              {label} <X className="size-3.5" />
            </button>
          ))}
        </div>
      )}

      {error && <Notice tone="destructive" className="mb-4">{tr('Không kết nối được API sản phẩm', 'Cannot connect to products API')}: {error}</Notice>}

      <div className="mt-5">
        {visible === null ? (
          <p className="text-sm text-muted-foreground">{tr('Đang tải sản phẩm...', 'Loading products...')}</p>
        ) : visible.length === 0 ? (
          <EmptyState {...EMPTY.products} />
        ) : (
          <ProductGrid>{visible.map((product) => <ProductCard key={product.id} product={product} />)}</ProductGrid>
        )}
      </div>

      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onChange={(next) => update({ page: next > 1 ? String(next) : '' })} />}
    </Container>
  );
}

function Pagination({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (page: number) => void }) {
  const { tr } = useLanguage();
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);

  return (
    <nav className="mt-8 flex items-center justify-center gap-1.5">
      <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={tr('Trang trước', 'Previous page')}><ChevronLeft /></Button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}
          <Button variant={p === page ? 'default' : 'outline'} size="icon" onClick={() => onChange(p)}>{p}</Button>
        </span>
      ))}
      <Button variant="outline" size="icon" disabled={page >= pageCount} onClick={() => onChange(page + 1)} aria-label={tr('Trang sau', 'Next page')}><ChevronRight /></Button>
    </nav>
  );
}
