import { useEffect, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Panel, PanelTitle } from '@/components/common/Page';
import { Field } from '@/components/common/Field';
import { ProductImage } from '@/components/common/ProductImage';
import { useLanguage } from '@/context/LanguageContext';
import { apiService, type BackendProduct } from '@/services/api';
import { errorMessage, formatNumber, formatPrice, MISSING } from '@/lib/format';
import { TabToolbar, tableBody, tableHead, type AdminTabProps } from './shared';

const PAGE_SIZE = 50;

/** Các ô của form — đúng tên cột articles.csv của H&M. */
const FORM_FIELDS = [
  { field: 'article_id', label: 'article_id', placeholder: 'e.g. 0108775015' },
  { field: 'prod_name', label: 'prod_name', required: true },
  { field: 'product_type_name', label: 'product_type_name' },
  { field: 'product_group_name', label: 'product_group_name' },
  { field: 'colour_group_name', label: 'colour_group_name' },
  { field: 'index_group_name', label: 'index_group_name' },
  { field: 'price', label: 'price (VND)', required: true, type: 'number', step: 'any', min: 0 },
  { field: 'quantity_in_stock', label: 'quantity_in_stock', type: 'number', step: '1', min: 0, placeholder: 'e.g. 100' },
  { field: 'image_url', label: 'image_url' },
] as const;

type FormState = Record<(typeof FORM_FIELDS)[number]['field'], string> & { id: string };

const EMPTY_FORM: FormState = {
  id: '', article_id: '', prod_name: '', product_type_name: '', product_group_name: '',
  colour_group_name: '', index_group_name: '', price: '', quantity_in_stock: '100', image_url: '',
};

/** Màn 12 · Admin · Sản phẩm. */
export function ProductsTab({ reloadKey, tabBar, onSuccess, onError }: AdminTabProps) {
  const { tr } = useLanguage();
  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiService.getCatalogPage({ q: debouncedQuery, sort: 'bestseller', page, page_size: PAGE_SIZE })
      .then((res) => {
        if (!active) return;
        setProducts(res.items);
        setTotal(res.total);
      })
      .catch((err) => active && onError(errorMessage(err, tr('Không tải được sản phẩm', 'Failed to load products'))))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, debouncedQuery, page]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = products;

  const edit = (p: BackendProduct) => setForm({
    id: p.id,
    article_id: p.article_id ?? '',
    prod_name: p.prod_name ?? '',
    product_type_name: p.product_type_name ?? '',
    product_group_name: p.product_group_name ?? '',
    colour_group_name: p.colour_group_name ?? '',
    index_group_name: p.index_group_name ?? '',
    price: String(p.price ?? ''),
    quantity_in_stock: String(p.quantity_in_stock ?? 0),
    image_url: p.image_url ?? '',
  });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const prodName = form.prod_name.trim();
    const price = Number(form.price);
    if (!prodName) return onError(tr('Tên sản phẩm không được để trống', 'Product name is required'));
    if (!Number.isFinite(price) || price < 0) return onError(tr('Giá sản phẩm không hợp lệ', 'Invalid product price'));
    setSaving(true);
    const articleId = form.article_id.trim();
    const payload: Partial<BackendProduct> = {
      article_id: articleId || null,
      product_code: articleId ? articleId.slice(0, 7) : null,
      prod_name: prodName,
      product_type_name: form.product_type_name.trim() || null,
      product_group_name: form.product_group_name.trim() || null,
      colour_group_name: form.colour_group_name.trim() || null,
      index_group_name: form.index_group_name.trim() || null,
      price,
      quantity_in_stock: form.quantity_in_stock === '' ? 0 : Math.max(0, Math.trunc(Number(form.quantity_in_stock))),
      image_url: form.image_url.trim() || null,
      is_active: true,
    };
    try {
      const saved = form.id ? await apiService.updateProduct(form.id, payload) : await apiService.createProduct(payload);
      setProducts((prev) => (form.id ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev.slice(0, PAGE_SIZE - 1)]));
      if (!form.id) setTotal((t) => t + 1);
      onSuccess(form.id ? tr('Đã cập nhật sản phẩm', 'Product updated') : tr('Đã tạo sản phẩm', 'Product created'));
      setForm(EMPTY_FORM);
    } catch (err) {
      onError(errorMessage(err, tr('Không lưu được sản phẩm', 'Failed to save product')));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: BackendProduct) => {
    if (!confirm(tr(`Xóa sản phẩm ${p.prod_name}?`, `Hide product ${p.prod_name}?`))) return;
    try {
      await apiService.deleteProduct(p.id);
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
      setTotal((t) => Math.max(0, t - 1));
      onSuccess(tr('Đã xóa sản phẩm', 'Product hidden'));
    } catch (err) {
      onError(errorMessage(err, tr('Không xóa được sản phẩm', 'Failed to hide product')));
    }
  };

  return (
    <>
      <TabToolbar tabBar={tabBar}>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder={tr('Tìm tên, article_id, loại...', 'Search name, article_id, type...')}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground tabular-nums">
          <span>
            {loading
              ? tr('Đang tải...', 'Loading...')
              : tr(
                  `Hiển thị ${formatNumber(visible.length)} / ${formatNumber(total)} sản phẩm`,
                  `Showing ${formatNumber(visible.length)} / ${formatNumber(total)} products`,
                )}
          </span>
          {pageCount > 1 && (
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>{tr('Trước', 'Prev')}</Button>
              <span className="px-1">{safePage}/{pageCount}</span>
              <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>{tr('Sau', 'Next')}</Button>
            </div>
          )}
        </div>
      </TabToolbar>
      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <Panel>
          <PanelTitle>{form.id ? tr('Sửa sản phẩm', 'Edit product') : tr('Thêm sản phẩm', 'Add product')}</PanelTitle>
          <form onSubmit={save} className="space-y-3">
            {FORM_FIELDS.map((f) => (
              <Field key={f.field} label={f.label} htmlFor={f.field}>
                <Input
                  id={f.field}
                  type={'type' in f ? f.type : 'text'}
                  step={'step' in f ? f.step : undefined}
                  min={'min' in f ? f.min : undefined}
                  placeholder={'placeholder' in f ? f.placeholder : undefined}
                  required={'required' in f && f.required}
                  value={form[f.field]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [f.field]: e.target.value }))}
                />
              </Field>
            ))}
            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={saving}>{saving ? tr('Đang lưu...', 'Saving...') : tr('Lưu', 'Save')}</Button>
              <Button type="button" variant="outline" onClick={() => setForm(EMPTY_FORM)}>Reset</Button>
            </div>
          </form>
        </Panel>

        <div className="max-h-[720px] overflow-auto rounded-[10px] bg-card shadow-card">
          <table className="w-full text-sm">
            <thead className={`${tableHead} sticky top-0`}>
              <tr>
                <th>{tr('Tên', 'Name')}</th>
                <th>{tr('Loại', 'Type')}</th>
                <th>{tr('Giá', 'Price')}</th>
                <th>{tr('Kho', 'Stock')}</th>
                <th>{tr('Bán tuần', 'Weekly sales')}</th>
                <th>{tr('Danh mục', 'Category')}</th>
                <th className="w-40">Action</th>
              </tr>
            </thead>
            <tbody className={tableBody}>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    {loading ? tr('Đang tải sản phẩm...', 'Loading products...') : tr('Không tìm thấy sản phẩm phù hợp.', 'No matching products found.')}
                  </td>
                </tr>
              ) : visible.map((p) => {
                const stock = p.quantity_in_stock ?? 0;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="flex max-w-[300px] items-center gap-3">
                        <ProductImage src={p.image_url} alt={p.prod_name} className="size-9 shrink-0 rounded-md" iconSize={14} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{p.prod_name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{p.article_id ?? MISSING}</p>
                        </div>
                      </div>
                    </td>
                    <td>{p.product_type_name || MISSING}</td>
                    <td className="whitespace-nowrap font-semibold text-primary">{formatPrice(p.price)}</td>
                    <td className="tabular-nums">
                      <Badge variant={stock > 0 ? 'neutral' : 'danger'}>{formatNumber(stock)}</Badge>
                    </td>
                    <td className="tabular-nums">{formatNumber(p.sales_last_week)}</td>
                    <td>{p.index_group_name || MISSING}</td>
                    <td>
                      <div className="flex gap-1">
                        <Button variant="outline" size="sm" onClick={() => edit(p)}>{tr('Sửa', 'Edit')}</Button>
                        <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => remove(p)}>{tr('Xóa', 'Hide')}</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
