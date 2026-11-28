import { useEffect, useMemo, useState } from 'react';
import { Download, Filter, Layers, SearchX, SlidersHorizontal, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Container, PageHeader, Panel, PanelTitle } from '@/components/common/Page';
import { Bar, gradientAt } from '@/components/common/Gradient';
import { Notice } from '@/components/common/Notice';
import { tableBody, tableHead } from '@/components/common/table';
import { translateCandidateSource, translateSegment, useLanguage } from '@/context/LanguageContext';
import { useShop } from '@/context/ShopContext';
import { apiService, type ErrorAnalysis } from '@/services/api';
import { uniqueValues } from '@/lib/product';
import { errorMessage, formatMetric, formatNumber, MISSING } from '@/lib/format';

const CUSTOMER_SEGMENTS = ['cold start', '1–2 giao dịch', '3–10 giao dịch', '>10 giao dịch'];
const CANDIDATE_SOURCES = ['Mua lại', 'Bán chạy tuần', 'Bán chạy theo tuổi', 'Cùng product_code', 'Co-purchase', 'Tất cả nguồn'];

function downloadCsv(filename: string, rows: Array<Array<string | number | null | undefined>>) {
  const escape = (v: string | number | null | undefined) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(escape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Màn 18 · Phân tích lỗi. */
export function ErrorAnalysisPage() {
  const { products } = useShop();
  const { lang, tr } = useLanguage();
  const [data, setData] = useState<ErrorAnalysis | null>(null);
  const [error, setError] = useState('');
  const [topN, setTopN] = useState(12);
  const [recomputing, setRecomputing] = useState(false);

  useEffect(() => {
    let active = true;
    apiService.getErrorAnalysis()
      .then((d) => active && setData(d))
      .catch((err) => active && setError(errorMessage(err, tr('Chưa có API phân tích lỗi', 'Error analysis API unavailable'))));
    apiService.getTrainingStatus()
      .then((st) => {
        if (!active) return;
        const currentTopN = st.config?.top_n;
        if (typeof currentTopN === 'number' && currentTopN >= 1 && currentTopN <= 50) setTopN(currentTopN);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [tr]);

  // Thiếu dữ liệu → vẫn liệt kê đủ hàng, số để `—`.
  const customerRows = useMemo(
    () => CUSTOMER_SEGMENTS.map((segment) => data?.by_customer.find((r) => r.segment === segment) ?? { segment }),
    [data],
  );
  const productRows = useMemo(
    () => (data?.by_product_group.length ? data.by_product_group : uniqueValues(products, (p) => p.productGroup).map((product_group_name) => ({ product_group_name }))),
    [data, products],
  ) as ErrorAnalysis['by_product_group'];
  const sourceRows = CANDIDATE_SOURCES.map((source) => data?.candidate_recall.find((r) => r.source === source) ?? { source, recall: null });
  const features = [...(data?.feature_importance ?? [])].sort((a, b) => b.importance - a.importance).slice(0, 8);
  const maxImportance = Math.max(0, ...features.map((f) => f.importance));

  const exportCsv = () => downloadCsv('error-analysis.csv', [
    [tr('Theo nhóm khách', 'By customer group')],
    ['segment', 'customers', 'map12', 'recall12'],
    ...customerRows.map((r) => [translateSegment(r.segment, lang), r.customers, r.map12, r.recall12]),
    [],
    [tr('Theo nhóm sản phẩm', 'By product group')],
    ['product_group_name', 'purchases', 'precision12', 'recall12'],
    ...productRows.map((r) => [r.product_group_name, r.purchases, r.precision12, r.recall12]),
    [],
    ['Feature importance'],
    ['feature', 'importance'],
    ...features.map((f) => [f.feature, f.importance]),
    [],
    [tr('Ứng viên bị bỏ sót', 'Candidate recall by channel')],
    ['source', 'recall'],
    ...sourceRows.map((r) => [translateCandidateSource(r.source, lang), r.recall]),
  ]);

  const topNInvalid = !Number.isInteger(topN) || topN < 1 || topN > 50;

  const recompute = async () => {
    if (topNInvalid) return;
    setRecomputing(true);
    try {
      const response = await apiService.recomputeRecommendations(topN);
      toast.success(response.message || tr(`Đã tính lại với Top ${topN}`, `Recomputed with Top ${topN}`));
    } catch (err) {
      toast.error(errorMessage(err, tr('Không tính lại được gợi ý', 'Failed to recompute recommendations')));
    } finally {
      setRecomputing(false);
    }
  };

  return (
    <Container className="py-8">
      <PageHeader
        icon={SearchX}
        title={tr('Phân tích lỗi', 'Error Analysis')}
        description={tr('Model sai ở đâu: theo nhóm khách, nhóm sản phẩm và nguồn ứng viên', 'Where the model misses: by customer segment, product group, and retrieval channel')}
        actions={<Button variant="outline" onClick={exportCsv}><Download /> {tr('Xuất CSV', 'Export CSV')}</Button>}
      />
      {error && (
        <Notice tone="warning" className="mb-5">
          {tr(`Không lấy được dữ liệu phân tích: ${error}. Các số hiển thị “${MISSING}”.`, `Unable to load analysis data: ${error}. Missing values shown as “${MISSING}”.`)}
        </Notice>
      )}

      <div className="mb-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle icon={Users}>{tr('Theo nhóm khách', 'By Customer Group')}</PanelTitle>
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th>{tr('Nhóm', 'Segment')}</th>
                  <th>{tr('Số khách', 'Customers')}</th>
                  <th>MAP@12</th>
                  <th>Recall@12</th>
                </tr>
              </thead>
              <tbody className={tableBody}>
                {customerRows.map((r) => (
                  <tr key={r.segment} className="hover:bg-muted/50 transition-colors">
                    <td className="font-semibold flex items-center gap-2">
                      <span className={`inline-block size-2 rounded-full ${r.segment === 'cold start' ? 'bg-[#A86A12]' : 'bg-[#2E7D4F]'}`} />
                      {translateSegment(r.segment, lang)}
                    </td>
                    <td className="tabular-nums">{formatNumber('customers' in r ? r.customers : null)}</td>
                    <td className="tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="min-w-12 font-medium">{formatMetric('map12' in r ? r.map12 : null)}</span>
                        {'map12' in r && r.map12 != null && (
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                            <div className="h-full rounded-full bg-gradient-to-r from-[#FF7A3D] to-[#E8112D]" style={{ width: `${Math.min(100, (r.map12 / 0.05) * 100)}%` }} />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="min-w-12 font-medium">{formatMetric('recall12' in r ? r.recall12 : null)}</span>
                        {'recall12' in r && r.recall12 != null && (
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                            <div className="h-full rounded-full bg-gradient-to-r from-[#FF9F5A] to-[#FF5E7E]" style={{ width: `${Math.min(100, (r.recall12 / 0.1) * 100)}%` }} />
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <PanelTitle icon={Layers}>{tr('Theo nhóm sản phẩm', 'By Product Group')}</PanelTitle>
          <div className="-mx-6 max-h-[320px] overflow-auto">
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th>product_group_name</th>
                  <th>{tr('Số món mua', 'Purchases')}</th>
                  <th>Precision@12</th>
                  <th>Recall@12</th>
                </tr>
              </thead>
              <tbody className={tableBody}>
                {productRows.length === 0 ? (
                  <tr><td colSpan={4} className="text-muted-foreground">{MISSING}</td></tr>
                ) : productRows.map((r) => (
                  <tr key={r.product_group_name}>
                    <td className="font-semibold">{r.product_group_name}</td>
                    <td className="tabular-nums">{formatNumber(r.purchases)}</td>
                    <td className="tabular-nums">{formatMetric(r.precision12)}</td>
                    <td className="tabular-nums">{formatMetric(r.recall12)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle icon={SlidersHorizontal}>Feature importance (Random Forest)</PanelTitle>
          {features.length === 0 ? (
            <p className="text-sm text-muted-foreground">{MISSING} {tr('Chưa có feature importance từ lần huấn luyện.', 'No feature importance available from training run.')}</p>
          ) : (
            <div className="space-y-3">
              {features.map((f, i) => (
                <div key={f.feature} className="grid grid-cols-[160px_1fr_56px] items-center gap-3 text-[13px]">
                  <span className="truncate font-mono text-xs">{f.feature}</span>
                  <Bar value={f.importance} max={maxImportance} background={gradientAt(i, '90deg')} />
                  <span className="text-right font-semibold tabular-nums">{f.importance.toFixed(3)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <PanelTitle icon={Filter}>{tr('Ứng viên bị bỏ sót', 'Candidate Recall by Channel')}</PanelTitle>
          <p className="mb-4 text-[13px] text-muted-foreground">
            {tr('Recall của tập ứng viên theo nguồn sinh.', 'Stage-1 candidate pool recall broken down by retrieval channel.')}
          </p>
          <div className="mb-6 space-y-3">
            {sourceRows.map((r, i) => (
              <div key={r.source} className="grid grid-cols-[150px_1fr_56px] items-center gap-3 text-[13px]">
                <span className="truncate">{translateCandidateSource(r.source, lang)}</span>
                <Bar value={r.recall} background={gradientAt(i, '90deg')} />
                <span className="text-right font-semibold tabular-nums">{formatMetric(r.recall)}</span>
              </div>
            ))}
          </div>
          {/* Khối "Adjust n" trong sơ đồ kiến trúc */}
          <div className="flex flex-wrap items-end gap-3 rounded-lg bg-muted p-4">
            <label className="space-y-1.5">
              <span className="block text-[13px] font-semibold">{tr('Điều chỉnh Top n (1–50)', 'Adjust Top-n (1–50)')}</span>
              <Input type="number" min={1} max={50} value={Number.isNaN(topN) ? '' : topN} onChange={(e) => setTopN(Number(e.target.value))} className="w-28" />
            </label>
            <Button onClick={recompute} disabled={recomputing || topNInvalid}>
              {recomputing ? tr('Đang tính...', 'Recomputing...') : tr('Áp dụng & tính lại', 'Apply & Recompute')}
            </Button>
          </div>
        </Panel>
      </div>
    </Container>
  );
}
