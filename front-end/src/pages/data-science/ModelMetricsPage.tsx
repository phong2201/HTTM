import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, BarChart3, Crosshair, Eye, Gauge, Heart, Layers, ListOrdered, RefreshCw, Scissors, ShoppingBag, Sparkles, Target, TrendingUp, X } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { cn } from '@/app/components/ui/utils';
import { Container, PageHeader, Panel, PanelTitle } from '@/components/common/Page';
import { Notice } from '@/components/common/Notice';
import { StatCard } from '@/components/common/StatCard';
import { Bar } from '@/components/common/Gradient';
import { tableBody, tableHead } from '@/components/common/table';
import { translateSplitText, translateXaiFactor, useLanguage } from '@/context/LanguageContext';
import { apiService, type ActivityEvent, type ActivityTrack, type MetricSet, type ModelMetrics, type ModelRun, type OnlineMetrics, type RecommendationExplanation } from '@/services/api';
import { errorMessage, formatDateTime, formatMetric, formatNumber, formatPrice, MISSING } from '@/lib/format';
import { useAutoRefresh } from '@/lib/useAutoRefresh';

const KPIS: Array<{ key: keyof MetricSet; vi: string; en: string; icon: typeof Target }> = [
  { key: 'map12', vi: 'MAP@12', en: 'MAP@12', icon: Target },
  { key: 'recall12', vi: 'Recall@12', en: 'Recall@12', icon: Crosshair },
  { key: 'precision12', vi: 'Precision@12', en: 'Precision@12', icon: Gauge },
  { key: 'ndcg12', vi: 'NDCG@12', en: 'NDCG@12', icon: ListOrdered },
  { key: 'candidate_recall', vi: 'Recall ứng viên', en: 'Candidate Recall', icon: Layers },
];

const SERIES = [
  { key: 'model', vi: 'Random Forest', en: 'Random Forest', background: 'linear-gradient(90deg, #FF7A3D, #FFC93C)' },
  { key: 'bestseller', vi: 'BL1 · Top-12 bán chạy', en: 'BL1 · Weekly bestsellers', background: 'linear-gradient(90deg, #FF5E7E, #FFB38A)' },
  { key: 'repurchase', vi: 'BL2 · Mua lại gần nhất', en: 'BL2 · Recent repurchase', background: '#DCCFD2' },
] as const;

const SPLITS = [
  { key: 'train', label: 'Train', bg: '#FFE3D3', fg: '#C2410C', flex: 6 },
  { key: 'val', label: 'Val', bg: '#FFF3C4', fg: '#A16207', flex: 1 },
  { key: 'test', label: 'Test', bg: '#FFE3E8', fg: '#E8112D', flex: 1 },
] as const;

const RUN_STATUS: Record<string, { vi: string; en: string; tone: 'success' | 'warning' | 'danger' }> = {
  written: { vi: 'Đã ghi Recommendations', en: 'Imported', tone: 'success' },
  worse_than_baseline: { vi: 'Kém hơn baseline', en: 'Below baseline', tone: 'warning' },
  data_error: { vi: 'Lỗi dữ liệu', en: 'Data error', tone: 'danger' },
};

/** Màn 16 · Model metrics. Chịu được thiếu dữ liệu: mọi số thiếu → `—`. */
export function ModelMetricsPage() {
  const { lang, tr } = useLanguage();
  const [data, setData] = useState<ModelMetrics | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    apiService.getModelMetrics()
      .then(setData)
      .catch((err) => { setData(null); setError(errorMessage(err, tr('Chưa có API metrics model', 'Model metrics API unavailable'))); });
  }, [tr]);

  useEffect(load, [load]);

  const metrics = data?.metrics ?? {};
  const hasComparison = Boolean(data?.baselines);
  const groups = [
    { key: 'map12' as const, label: 'MAP@12' },
    { key: 'recall12' as const, label: 'Recall@12' },
  ];
  const valueOf = (series: (typeof SERIES)[number]['key'], key: 'map12' | 'recall12') =>
    series === 'model' ? metrics[key] : data?.baselines?.[series]?.[key];
  const groupMax = (key: 'map12' | 'recall12') =>
    Math.max(0, ...SERIES.map((s) => valueOf(s.key, key) ?? 0));

  return (
    <Container className="py-8">
      <PageHeader
        icon={BarChart3}
        title={tr('Model metrics', 'Model Metrics')}
        description={tr('Đánh giá Random Forest ranker trên tập validation', 'Random Forest ranker evaluation on the validation week')}
        actions={
          <>
            <Badge variant="info">{data?.run_id ?? 'run_—'} · {formatDateTime(data?.created_at)}</Badge>
            <Button variant="outline" onClick={load}><RefreshCw /> {tr('Tải lại', 'Refresh')}</Button>
          </>
        }
      />
      {error && (
        <Notice tone="warning" className="mb-5">
          {tr(`Không lấy được metrics: ${error}. Các số hiển thị “${MISSING}”.`, `Unable to fetch metrics: ${error}. Missing values shown as “${MISSING}”.`)}
        </Notice>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {KPIS.map(({ key, vi, en, icon }, i) => {
          let badge: string | undefined;
          let badgeTone: 'positive' | 'neutral' | 'info' = 'positive';
          if (key === 'map12' && metrics.map12 != null && data?.baselines?.repurchase?.map12) {
            const diff = (metrics.map12 / data.baselines.repurchase.map12 - 1) * 100;
            badge = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}% vs BL2`;
            badgeTone = diff >= 0 ? 'positive' : 'neutral';
          } else if (key === 'ndcg12' && metrics.ndcg12 != null && data?.baselines?.repurchase?.ndcg12) {
            const diff = (metrics.ndcg12 / data.baselines.repurchase.ndcg12 - 1) * 100;
            badge = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}% vs BL2`;
            badgeTone = diff >= 0 ? 'positive' : 'neutral';
          } else if (key === 'recall12' && metrics.recall12) {
            badge = 'Top 12';
            badgeTone = 'info';
          } else if (key === 'candidate_recall' && metrics.candidate_recall) {
            badge = '100 cand';
            badgeTone = 'neutral';
          }
          return (
            <StatCard
              key={key}
              index={i}
              icon={icon}
              label={lang === 'en' ? en : vi}
              value={formatMetric(metrics[key])}
              badge={badge}
              badgeTone={badgeTone}
            />
          );
        })}
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle icon={Activity} aside={!hasComparison && <Badge variant="warning">{tr('Chưa có dữ liệu so sánh', 'No baseline data')}</Badge>}>
            {tr('Random Forest so với baseline', 'Random Forest vs Baselines')}
          </PanelTitle>
          <div className="space-y-6">
            {groups.map(({ key, label }) => (
              <div key={key}>
                <p className="mb-2 text-sm font-bold">{label}</p>
                <div className="space-y-2">
                  {SERIES.map((s) => (
                    <div key={s.key} className="grid grid-cols-[175px_1fr_64px] items-center gap-3 text-[13px]">
                      <span className="truncate text-muted-foreground">{s[lang]}</span>
                      <Bar value={valueOf(s.key, key)} max={groupMax(key)} background={s.background} />
                      <span className="text-right font-semibold tabular-nums">{formatMetric(valueOf(s.key, key))}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <PanelTitle icon={Scissors}>{tr('Chia dữ liệu theo thời gian', 'Temporal Data Split')}</PanelTitle>
          <div className="mb-5 flex h-12 overflow-hidden rounded-lg text-sm font-bold">
            {SPLITS.map((s) => (
              <div key={s.key} className="flex items-center justify-center" style={{ flex: s.flex, background: s.bg, color: s.fg }}>{s.label}</div>
            ))}
          </div>
          <ul className="space-y-2 text-sm">
            {SPLITS.map((s) => (
              <li key={s.key} className="flex gap-2">
                <span className="w-12 shrink-0 font-bold" style={{ color: s.fg }}>{s.label}</span>
                <span className="text-muted-foreground">{translateSplitText(data?.split?.[s.key], lang) ?? MISSING}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground">
            {tr('Mọi feature chỉ tính từ dữ liệu trước cutoff (chống rò rỉ).', 'Every feature is computed strictly from transactions before the cutoff (no temporal leakage).')}
          </p>
        </Panel>
      </div>

      <OnlineMetricsPanel />

      <LiveActivityTrackPanel />

      <Panel>
        <PanelTitle icon={TrendingUp}>{tr('Lịch sử lần chạy & Tiến hóa MAP@12', 'Run History & MAP@12 Progression')}</PanelTitle>
        <VersionHistoryChart runs={data?.runs ?? []} />
        <RunsTable runs={data?.runs ?? []} />
      </Panel>
    </Container>
  );
}

const percent = (value?: number | null) => (value == null ? MISSING : `${(value * 100).toFixed(1)}%`);

/** Gợi ý trên đơn mua thật của web — tự cập nhật khi Buyer xem gợi ý và đặt hàng. */
function OnlineMetricsPanel() {
  const { tr } = useLanguage();
  const [online, setOnline] = useState<OnlineMetrics | null>(null);
  const [error, setError] = useState('');

  useAutoRefresh(() => {
    apiService.getOnlineMetrics(30)
      .then((d) => { setOnline(d); setError(''); })
      .catch((err) => setError(errorMessage(err, tr('Không tải được số liệu đơn web', 'Failed to load web order metrics'))));
  });

  const days = online?.daily.slice(-14) ?? [];
  const dayMax = Math.max(1, ...days.map((d) => d.purchased_items));
  const cards = [
    {
      label: tr('Món đã mua từng được gợi ý', 'Recommended item hit rate'),
      value: percent(online?.hit_rate),
      icon: Target,
      badge: online ? `${online.purchased_items_recommended}/${online.purchased_items} ${tr('món', 'items')}` : undefined,
    },
    {
      label: tr('Đơn có món được gợi ý', 'Order hit rate'),
      value: percent(online?.order_hit_rate),
      icon: Crosshair,
      badge: online ? `${online.orders_with_recommended_item}/${online.orders} ${tr('đơn', 'orders')}` : undefined,
    },
    {
      label: tr('Gợi ý dẫn tới mua', 'Pair conversion rate'),
      value: percent(online?.conversion_rate),
      icon: Gauge,
      badge: online ? `${formatNumber(online.recommended_pairs)} ${tr('cặp khách–món', 'buyer–item pairs')}` : undefined,
    },
    {
      label: tr('Người mua nhận gợi ý', 'Buyers reached'),
      value: formatNumber(online?.buyers_reached),
      icon: Activity,
      badge: online ? `${formatNumber(online.impressions)} ${tr('lượt hiển thị', 'impressions')}` : undefined,
    },
  ];

  return (
    <Panel className="mb-6">
      <PanelTitle icon={Activity}>
        {tr(
          `Đánh giá trên đơn mua thật của web (${online?.window_days ?? 30} ngày)`,
          `Online Evaluation on Live Web Orders (${online?.window_days ?? 30} days)`,
        )}
      </PanelTitle>
      {error && <Notice tone="destructive" className="mb-4">{error}</Notice>}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => (
          <StatCard key={c.label} icon={c.icon} label={c.label} value={c.value} index={i} badge={c.badge} badgeTone="info" />
        ))}
      </div>
      {days.length > 0 ? (
        <div className="space-y-1.5">
          {days.map((d) => (
            <div key={d.day} className="flex items-center gap-3 text-[13px]">
              <span className="w-24 shrink-0 text-muted-foreground">{d.day}</span>
              <div className="relative h-4 flex-1 overflow-hidden rounded bg-muted">
                <div className="absolute inset-y-0 left-0 bg-[#DCCFD2]" style={{ width: `${(d.purchased_items / dayMax) * 100}%` }} />
                <div className="absolute inset-y-0 left-0 bg-[#FF7A3D]" style={{ width: `${(d.recommended / dayMax) * 100}%` }} />
              </div>
              <span className="w-24 shrink-0 text-right font-semibold">{d.recommended}/{d.purchased_items} {tr('món', 'items')}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {MISSING} {tr('Chưa có đơn mua trên web trong khoảng thời gian này.', 'No web orders recorded in this window.')}
        </p>
      )}
      <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground">
        {tr(
          `Một món đã mua được tính là "từng được gợi ý" nếu nó xuất hiện trong danh sách gợi ý của chính người mua trong ${online?.attribution_days ?? 7} ngày trước khi đặt. Số liệu này đo trên web, tách biệt với MAP@12 offline trên dữ liệu H&M. Cam: món từng được gợi ý · xám: tổng món đã mua.`,
          `A purchased item is attributed to recommendations if /predict returned it to the same buyer within ${online?.attribution_days ?? 7} days before checkout. These web metrics are separate from offline H&M MAP@12. Orange: attributed items · grey: total purchased items.`,
        )}
      </p>
    </Panel>
  );
}

const EVENT_META: Record<string, { vi: string; en: string; tone: 'success' | 'info' | 'warning' | 'neutral'; icon: typeof Eye }> = {
  PURCHASED: { vi: 'Đặt mua', en: 'Purchased', tone: 'success', icon: ShoppingBag },
  ADDED_TO_CART: { vi: 'Thêm giỏ hàng', en: 'Added to cart', tone: 'info', icon: ShoppingBag },
  ADDED_TO_WISHLIST: { vi: 'Thêm Wishlist', en: 'Wishlisted', tone: 'warning', icon: Heart },
  VIEWED: { vi: 'Xem sản phẩm', en: 'Viewed', tone: 'neutral', icon: Eye },
  REMOVED_FROM_CART: { vi: 'Bỏ giỏ hàng', en: 'Removed from cart', tone: 'neutral', icon: Eye },
  REMOVED_FROM_WISHLIST: { vi: 'Bỏ Wishlist', en: 'Removed wishlist', tone: 'neutral', icon: Eye },
};

const ACTIVITY_FILTERS = [
  { key: 'all', vi: 'Tất cả', en: 'All' },
  { key: 'purchases', vi: 'Mua hàng', en: 'Purchases' },
  { key: 'cart_wishlist', vi: 'Giỏ / Wishlist', en: 'Cart / Wishlist' },
  { key: 'views', vi: 'Lượt xem', en: 'Views' },
] as const;

type ActivityFilterKey = (typeof ACTIVITY_FILTERS)[number]['key'];

const ACTIVITY_SERIES = [
  { filterKey: 'purchases', dataKey: 'purchases', vi: 'Đặt mua', en: 'Purchases', colorVi: 'Đỏ', colorEn: 'Red', color: 'bg-[#E8112D]' },
  { filterKey: 'cart_wishlist', dataKey: 'cart_wishlist', vi: 'Giỏ/Wishlist', en: 'Cart/Wishlist', colorVi: 'Cam', colorEn: 'Orange', color: 'bg-[#FF7A3D]' },
  { filterKey: 'views', dataKey: 'views', vi: 'Xem', en: 'Views', colorVi: 'Xám', colorEn: 'Grey', color: 'bg-[#DCCFD2]' },
] as const;

/** Theo dõi sự kiện thực tế trên web (2026+) + click để mở XAI Drawer giải thích điểm số. */
function LiveActivityTrackPanel() {
  const { lang, tr } = useLanguage();
  const [filter, setFilter] = useState<ActivityFilterKey>('all');
  const [track, setTrack] = useState<ActivityTrack | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<ActivityEvent | null>(null);
  const [explanation, setExplanation] = useState<RecommendationExplanation | null>(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const explainReqRef = useRef(0);

  const load = useCallback(() => {
    apiService.getActivityTrack(30, 50, filter)
      .then((d) => { setTrack(d); setError(''); })
      .catch((err) => setError(errorMessage(err, tr('Không tải được nhật ký hoạt động web', 'Failed to load web activity log'))));
  }, [filter, tr]);

  useAutoRefresh(load, [filter]);

  const openExplain = (ev: ActivityEvent) => {
    const reqId = ++explainReqRef.current;
    setSelected(ev);
    setExplanation(null);
    setLoadingExplain(true);
    apiService.explainRecommendation(ev.user_id, ev.product_id)
      .then((res) => { if (explainReqRef.current === reqId) setExplanation(res); })
      .catch(() => { if (explainReqRef.current === reqId) setExplanation(null); })
      .finally(() => { if (explainReqRef.current === reqId) setLoadingExplain(false); });
  };

  const daily = track?.daily_activity.slice(-14) ?? [];
  const visibleSeries: readonly (typeof ACTIVITY_SERIES)[number][] =
    filter === 'all' ? ACTIVITY_SERIES : ACTIVITY_SERIES.filter((s) => s.filterKey === filter);
  const dayTotal = (d: (typeof daily)[number]): number =>
    visibleSeries.reduce<number>((sum, s) => sum + d[s.dataKey], 0);
  const dailyMax = Math.max(1, ...daily.map(dayTotal));
  const activeFilterObj = ACTIVITY_FILTERS.find((f) => f.key === filter) ?? ACTIVITY_FILTERS[0];
  const activeFilterLabel = activeFilterObj[lang];
  const legendText = filter === 'all'
    ? visibleSeries.map((s) => `${lang === 'en' ? s.colorEn : s.colorVi}: ${s[lang]}`).join(' · ')
    : tr(
        `Đang lọc: ${visibleSeries[0].vi} (${visibleSeries[0].colorVi})`,
        `Filtering: ${visibleSeries[0].en} (${visibleSeries[0].colorEn})`,
      );

  return (
    <>
      <Panel id="live-activity-track" className="mb-6 scroll-mt-20">
        <PanelTitle
          icon={Activity}
          aside={
            <div className="flex flex-wrap gap-1.5">
              {ACTIVITY_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition',
                    filter === f.key
                      ? 'bg-primary text-white shadow-2xs'
                      : 'bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f[lang]}
                </button>
              ))}
            </div>
          }
        >
          {tr('Nhật ký hoạt động Web thực tế (Live Track · tách riêng khỏi dữ liệu 2020)', 'Live Web Activity Track (separated from 2018–2020 H&M dataset)')}
        </PanelTitle>

        {error && <Notice tone="destructive" className="mb-4">{error}</Notice>}

        <div className="mb-5 grid gap-3 sm:grid-cols-4">
          {[
            { filterKey: 'all' as const, label: tr('Tổng tương tác (30 ngày)', 'Total interactions (30d)'), val: track?.summary.total ?? 0, tone: 'text-foreground' },
            { filterKey: 'views' as const, label: tr('Lượt xem sản phẩm', 'Product views'), val: track?.summary.views ?? 0, tone: 'text-muted-foreground' },
            { filterKey: 'cart_wishlist' as const, label: tr('Thêm giỏ / Wishlist', 'Cart / Wishlist adds'), val: track?.summary.cart_wishlist ?? 0, tone: 'text-[#C2410C]' },
            { filterKey: 'purchases' as const, label: tr('Đơn đặt mua thật', 'Real web orders'), val: track?.summary.purchases ?? 0, tone: 'text-primary' },
          ].map((item) => {
            const active = filter === item.filterKey;
            const dimmed = filter !== 'all' && !active;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setFilter(item.filterKey)}
                className={cn(
                  'rounded-xl border px-4 py-3 text-left transition',
                  active && filter !== 'all'
                    ? 'border-primary bg-card ring-2 ring-primary/15 shadow-xs'
                    : 'border-border bg-muted/40 hover:border-border/80 hover:bg-muted/60',
                  dimmed && 'opacity-55 hover:opacity-95',
                )}
              >
                <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                <p className={cn('mt-1 text-2xl font-black tabular-nums', item.tone)}>{formatNumber(item.val)}</p>
              </button>
            );
          })}
        </div>

        {daily.length > 0 && (
          <div className="mb-5 rounded-xl border border-border bg-muted/25 p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>
                {tr('Phân bố tương tác web gần đây theo ngày', 'Recent daily web interaction breakdown')}
                {filter !== 'all' ? ` · ${activeFilterLabel}` : ''}
              </span>
              <span>{legendText}</span>
            </div>
            <div className="space-y-1.5">
              {daily.map((d) => {
                const count = dayTotal(d);
                return (
                  <div key={d.day} className={cn('flex items-center gap-3 text-xs transition-opacity', count === 0 && 'opacity-40')}>
                    <span className="w-24 shrink-0 text-muted-foreground tabular-nums">{d.day}</span>
                    <div className="flex h-3.5 flex-1 overflow-hidden rounded bg-muted">
                      {visibleSeries.map((s) =>
                        d[s.dataKey] > 0 ? (
                          <div
                            key={s.dataKey}
                            className={s.color}
                            style={{ width: `${(d[s.dataKey] / dailyMax) * 100}%` }}
                            title={`${s[lang]}: ${d[s.dataKey]}`}
                          />
                        ) : null,
                      )}
                    </div>
                    <span className="w-24 shrink-0 text-right font-semibold tabular-nums">{count} {tr('sự kiện', count === 1 ? 'event' : 'events')}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {track && track.events.length > 0 ? (
          <div className="-mx-6 max-h-[380px] overflow-auto">
            <table className="w-full text-sm">
              <thead className={tableHead}>
                <tr>
                  <th>{tr('Thời gian', 'Timestamp')}</th>
                  <th>{tr('Người dùng', 'User')}</th>
                  <th>{tr('Hành vi', 'Event')}</th>
                  <th>{tr('Sản phẩm', 'Product')}</th>
                  <th>{tr('Giá trị', 'Value')}</th>
                  <th>{tr('Điểm RF', 'RF Score')}</th>
                  <th>{tr('Gợi ý / XAI', 'Rec / XAI')}</th>
                </tr>
              </thead>
              <tbody className={tableBody}>
                {track.events.map((ev) => {
                  const meta = EVENT_META[ev.event_type] ?? { vi: ev.event_type, en: ev.event_type, tone: 'neutral' as const, icon: Eye };
                  const EvIcon = meta.icon;
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => openExplain(ev)}
                      className="cursor-pointer transition-colors hover:bg-accent/50"
                      title={tr('Bấm để xem giải thích XAI (RF + Session Rerank)', 'Click to inspect XAI score breakdown (RF + Session Rerank)')}
                    >
                      <td className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">{formatDateTime(ev.timestamp)}</td>
                      <td className="font-semibold">{ev.username}</td>
                      <td>
                        <Badge variant={meta.tone} className="inline-flex items-center gap-1">
                          <EvIcon className="size-3" /> {meta[lang]}
                        </Badge>
                      </td>
                      <td>
                        <div className="max-w-[240px] truncate font-medium">{ev.product_name}</div>
                        <div className="text-[11px] text-muted-foreground">{ev.product_group ?? MISSING}</div>
                      </td>
                      <td className="tabular-nums font-semibold">{formatPrice(ev.price)}</td>
                      <td className="tabular-nums text-xs">
                        {ev.rf_score != null ? (
                          <span className="font-semibold text-foreground">{ev.rf_score.toFixed(4)} <span className="text-muted-foreground">(#{ev.rf_rank})</span></span>
                        ) : (
                          <span className="text-muted-foreground">{MISSING}</span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          {ev.was_recommended && <Badge variant="success">{tr('Trúng gợi ý', 'Rec hit')}</Badge>}
                          <span className="text-xs font-semibold text-primary hover:underline">{tr('Giải thích →', 'Explain →')}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {filter === 'all'
              ? tr(`Chưa có tương tác nào trên web trong ${track?.window_days ?? 30} ngày gần nhất.`, `No web interactions recorded in the past ${track?.window_days ?? 30} days.`)
              : tr(`Chưa có sự kiện "${activeFilterLabel}" trong ${track?.window_days ?? 30} ngày gần nhất.`, `No "${activeFilterLabel}" events in the past ${track?.window_days ?? 30} days.`)}
          </p>
        )}
      </Panel>

      <XaiDrawer
        open={Boolean(selected)}
        event={selected}
        loading={loadingExplain}
        explanation={explanation}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

/** Ngăn kéo trượt phải giải thích chi tiết điểm số gợi ý (Random Forest + Session Rerank). */
function XaiDrawer({
  open,
  event,
  loading,
  explanation,
  onClose,
}: {
  open: boolean;
  event: ActivityEvent | null;
  loading: boolean;
  explanation: RecommendationExplanation | null;
  onClose: () => void;
}) {
  const { lang, tr } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const maxFactor = Math.max(0.01, ...(explanation?.factors.map((f) => Math.abs(f.contribution)) ?? [0.01]));

  return createPortal(
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[60] bg-black/50 transition-opacity"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={tr('Giải thích gợi ý (XAI)', 'Recommendation Explanation (XAI)')}
        className="fixed right-0 top-0 z-[60] flex h-dvh w-full max-w-[460px] flex-col bg-card shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
              <Sparkles className="size-3.5" /> {tr('Giải thích gợi ý (XAI)', 'Recommendation Explanation (XAI)')}
            </div>
            <h2 className="mt-0.5 text-lg font-black">{event?.product_name ?? tr('Chi tiết tương tác', 'Interaction details')}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-canvas" aria-label={tr('Đóng', 'Close')}>
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading ? (
            <p className="text-sm text-muted-foreground">{tr('Đang phân tích điểm số Random Forest & Session Rerank...', 'Analyzing Random Forest & Session Rerank scores...')}</p>
          ) : explanation ? (
            <>
              <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{tr('Người dùng', 'User')}</span>
                  <span className="font-bold">{explanation.user.username}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-muted-foreground">{tr('Nhóm / Mã mẫu', 'Group / Product code')}</span>
                  <span className="font-semibold">{explanation.product.product_group_name ?? MISSING} · {explanation.product.product_code ?? MISSING}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-muted-foreground">{tr('Giá bán & Bán chạy tuần', 'Price & Weekly sales')}</span>
                  <span className="font-semibold">
                    {formatPrice(explanation.product.price)} · {formatNumber(explanation.product.sales_last_week)} {tr('lượt', 'sold')}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {explanation.was_recommended && <Badge variant="success">{tr('Đã hiển thị trong Top gợi ý', 'Shown in Top recommendations')}</Badge>}
                  {explanation.purchased && <Badge variant="info">{tr('Đã đặt mua', 'Purchased')}</Badge>}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">RF Base Score</p>
                  <p className="mt-1 text-lg font-black tabular-nums">{explanation.rf_score.toFixed(4)}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {explanation.rf_rank ? `${tr('Hạng', 'Rank')} #${explanation.rf_rank}` : tr('Ngoài top RF', 'Outside RF top')}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Session Boost</p>
                  <p className="mt-1 text-lg font-black text-[#FF7A3D] tabular-nums">+{explanation.session_boost.toFixed(4)}</p>
                  <p className="text-[11px] text-muted-foreground">{tr('Hành vi 30 ngày', '30-day activity')}</p>
                </div>
                <div className="rounded-xl border border-primary/30 bg-accent/50 p-3">
                  <p className="text-[11px] font-medium text-primary">Final Score</p>
                  <p className="mt-1 text-lg font-black text-primary tabular-nums">{explanation.final_score.toFixed(4)}</p>
                  <p className="text-[11px] text-muted-foreground">{tr('Điểm xếp hạng', 'Ranking score')}</p>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-bold">{tr('Các yếu tố đóng góp (Factor Breakdown)', 'Contributing Factors (Factor Breakdown)')}</h3>
                <div className="space-y-3">
                  {explanation.factors.map((f, idx) => {
                    const pct = Math.min(100, (Math.abs(f.contribution) / maxFactor) * 100);
                    const color = f.kind === 'penalty' ? '#DC2626' : f.kind === 'session' ? '#FF7A3D' : '#E8112D';
                    const translated = translateXaiFactor(f, lang);
                    return (
                      <div key={idx} className="rounded-xl border border-border bg-card p-3">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{translated.label}</span>
                          <span className="tabular-nums" style={{ color }}>
                            {f.contribution >= 0 ? `+${f.contribution.toFixed(4)}` : f.contribution.toFixed(4)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{translated.detail}</p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{tr('Không lấy được thông tin giải thích cho mục này.', 'Unable to load explanation for this item.')}</p>
          )}
        </div>
      </aside>
    </>,
    document.body,
  );
}

/** Biểu đồ đường tiến hóa MAP@12 qua các phiên bản mô hình trong runs.json. */
function VersionHistoryChart({ runs }: { runs: ModelRun[] }) {
  const { tr } = useLanguage();
  const valid = runs.filter((r) => r.val_map12 != null);
  if (valid.length < 2) return null;

  const vals = valid.map((r) => r.val_map12!);
  const min = Math.min(...vals) * 0.95;
  const max = Math.max(...vals) * 1.03;
  const span = Math.max(0.001, max - min);
  const W = 680;
  const H = 150;
  const padX = 36;
  const padY = 20;

  const points = valid.map((r, i) => {
    const x = padX + (i / (valid.length - 1)) * (W - padX * 2);
    const y = H - padY - ((r.val_map12! - min) / span) * (H - padY * 2);
    return { x, y, run: r };
  });
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${points[0].x.toFixed(1)},${H - padY} ${line} ${points[points.length - 1].x.toFixed(1)},${H - padY}`;

  return (
    <div className="mb-5 rounded-xl border border-border bg-muted/30 p-4">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>
          {tr(
            `Tiến hóa MAP@12 (validation) qua các phiên bản (${valid.length} lần chạy)`,
            `Validation MAP@12 progression across versions (${valid.length} runs)`,
          )}
        </span>
        <span className="font-bold text-primary">{tr('Cao nhất', 'Best')}: {formatMetric(Math.max(...vals))}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full overflow-visible">
        <defs>
          <linearGradient id="hubMapGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E8112D" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#FF7A3D" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#hubMapGrad)" />
        <polyline fill="none" stroke="#E8112D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={line} />
        {points.map(({ x, y, run }) => (
          <g key={run.run_id}>
            <circle cx={x} cy={y} r="4.5" fill="#ffffff" stroke="#E8112D" strokeWidth="2.5" />
            <text x={x} y={y - 10} textAnchor="middle" className="fill-foreground text-[10px] font-bold">
              {run.val_map12!.toFixed(4)}
            </text>
            <text x={x} y={H - 4} textAnchor="middle" className="fill-muted-foreground text-[9px]">
              {run.run_id.slice(-6)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function RunsTable({ runs }: { runs: ModelRun[] }) {
  const { lang, tr } = useLanguage();
  if (runs.length === 0) return <p className="text-sm text-muted-foreground">{MISSING} {tr('Chưa có lần chạy nào được ghi nhận.', 'No training runs recorded yet.')}</p>;
  return (
    <div className="-mx-6 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr>
            <th>run_id</th>
            <th>{tr('Thời gian', 'Timestamp')}</th>
            <th>Subset</th>
            <th>n_estimators</th>
            <th>max_depth</th>
            <th>MAP@12 (val)</th>
            <th>{tr('Trạng thái', 'Status')}</th>
          </tr>
        </thead>
        <tbody className={tableBody}>
          {runs.map((run) => {
            const status = RUN_STATUS[run.status];
            return (
              <tr key={run.run_id}>
                <td className="font-mono text-xs">{run.run_id}</td>
                <td>{formatDateTime(run.created_at)}</td>
                <td>{run.subset ?? MISSING}</td>
                <td className="tabular-nums">{formatNumber(run.n_estimators)}</td>
                <td className="tabular-nums">{formatNumber(run.max_depth)}</td>
                <td className="font-semibold tabular-nums">{formatMetric(run.val_map12)}</td>
                <td><Badge variant={status?.tone ?? 'neutral'}>{status ? status[lang] : run.status}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
