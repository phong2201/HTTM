import { useCallback, useEffect, useState } from 'react';
import { Activity, BarChart3, Crosshair, Gauge, Layers, ListOrdered, RefreshCw, Scissors, Target } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Container, PageHeader, Panel, PanelTitle } from '@/components/common/Page';
import { Notice } from '@/components/common/Notice';
import { StatCard } from '@/components/common/StatCard';
import { Bar } from '@/components/common/Gradient';
import { tableBody, tableHead } from '@/components/common/table';
import { apiService, type MetricSet, type ModelMetrics, type ModelRun, type OnlineMetrics } from '@/services/api';
import { errorMessage, formatDateTime, formatMetric, formatNumber, MISSING } from '@/lib/format';
import { useAutoRefresh } from '@/lib/useAutoRefresh';

const KPIS: Array<{ key: keyof MetricSet; label: string; icon: typeof Target }> = [
  { key: 'map12', label: 'MAP@12', icon: Target },
  { key: 'recall12', label: 'Recall@12', icon: Crosshair },
  { key: 'precision12', label: 'Precision@12', icon: Gauge },
  { key: 'ndcg12', label: 'NDCG@12', icon: ListOrdered },
  { key: 'candidate_recall', label: 'Recall ứng viên', icon: Layers },
];

const SERIES = [
  { key: 'model', label: 'Random Forest', background: 'linear-gradient(90deg, #FF7A3D, #FFC93C)' },
  { key: 'bestseller', label: 'BL1 · Top-12 bán chạy', background: 'linear-gradient(90deg, #FF5E7E, #FFB38A)' },
  { key: 'repurchase', label: 'BL2 · Mua lại gần nhất', background: '#DCCFD2' },
] as const;

const SPLITS = [
  { key: 'train', label: 'Train', bg: '#FFE3D3', fg: '#C2410C', flex: 6 },
  { key: 'val', label: 'Val', bg: '#FFF3C4', fg: '#A16207', flex: 1 },
  { key: 'test', label: 'Test', bg: '#FFE3E8', fg: '#E8112D', flex: 1 },
] as const;

const RUN_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  written: { label: 'Đã ghi Recommendations', tone: 'success' },
  worse_than_baseline: { label: 'Kém hơn baseline', tone: 'warning' },
  data_error: { label: 'Lỗi dữ liệu', tone: 'danger' },
};

/** Màn 16 · Model metrics. Chịu được thiếu dữ liệu: mọi số thiếu → `—`. */
export function ModelMetricsPage() {
  const [data, setData] = useState<ModelMetrics | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    apiService.getModelMetrics()
      .then(setData)
      .catch((err) => { setData(null); setError(errorMessage(err, 'Chưa có API metrics model')); });
  }, []);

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
        title="Model metrics"
        description="Đánh giá Random Forest ranker trên tập validation"
        actions={
          <>
            <Badge variant="info">{data?.run_id ?? 'run_—'} · {formatDateTime(data?.created_at)}</Badge>
            <Button variant="outline" onClick={load}><RefreshCw /> Tải lại</Button>
          </>
        }
      />
      {error && <Notice tone="warning" className="mb-5">Không lấy được metrics: {error}. Các số hiển thị “{MISSING}”.</Notice>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {KPIS.map(({ key, label, icon }, i) => {
          let badge: string | undefined;
          let badgeTone: 'positive' | 'neutral' | 'info' = 'positive';
          if (key === 'map12' && metrics.map12 && data?.baselines?.repurchase?.map12) {
            const diff = ((metrics.map12 / data.baselines.repurchase.map12 - 1) * 100).toFixed(1);
            badge = `+${diff}% vs BL2`;
          } else if (key === 'ndcg12' && metrics.ndcg12 && data?.baselines?.repurchase?.ndcg12) {
            const diff = ((metrics.ndcg12 / data.baselines.repurchase.ndcg12 - 1) * 100).toFixed(1);
            badge = `+${diff}% vs BL2`;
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
              label={label}
              value={formatMetric(metrics[key])}
              badge={badge}
              badgeTone={badgeTone}
            />
          );
        })}
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle icon={Activity} aside={!hasComparison && <Badge variant="warning">Minh họa · chưa có số thật</Badge>}>
            Random Forest so với baseline
          </PanelTitle>
          <div className="space-y-6">
            {groups.map(({ key, label }) => (
              <div key={key}>
                <p className="mb-2 text-sm font-bold">{label}</p>
                <div className="space-y-2">
                  {SERIES.map((s) => (
                    <div key={s.key} className="grid grid-cols-[170px_1fr_64px] items-center gap-3 text-[13px]">
                      <span className="truncate text-muted-foreground">{s.label}</span>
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
          <PanelTitle icon={Scissors}>Chia dữ liệu theo thời gian</PanelTitle>
          <div className="mb-5 flex h-12 overflow-hidden rounded-lg text-sm font-bold">
            {SPLITS.map((s) => (
              <div key={s.key} className="flex items-center justify-center" style={{ flex: s.flex, background: s.bg, color: s.fg }}>{s.label}</div>
            ))}
          </div>
          <ul className="space-y-2 text-sm">
            {SPLITS.map((s) => (
              <li key={s.key} className="flex gap-2">
                <span className="w-12 shrink-0 font-bold" style={{ color: s.fg }}>{s.label}</span>
                <span className="text-muted-foreground">{data?.split?.[s.key] ?? MISSING}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground">Mọi feature chỉ tính từ dữ liệu trước cutoff (chống rò rỉ).</p>
        </Panel>
      </div>

      <OnlineMetricsPanel />

      <Panel>
        <PanelTitle>Lịch sử lần chạy</PanelTitle>
        <RunsTable runs={data?.runs ?? []} />
      </Panel>
    </Container>
  );
}

const percent = (value?: number | null) => (value == null ? MISSING : `${(value * 100).toFixed(1)}%`);

/** Gợi ý trên đơn mua thật của web — tự cập nhật khi Buyer xem gợi ý và đặt hàng. */
function OnlineMetricsPanel() {
  const [online, setOnline] = useState<OnlineMetrics | null>(null);
  const [error, setError] = useState('');

  useAutoRefresh(() => {
    apiService.getOnlineMetrics(30)
      .then((d) => { setOnline(d); setError(''); })
      .catch((err) => setError(errorMessage(err, 'Không tải được số liệu đơn web')));
  });

  const days = online?.daily.slice(-14) ?? [];
  const dayMax = Math.max(1, ...days.map((d) => d.purchased_items));
  const cards = [
    { label: 'Món đã mua từng được gợi ý', value: percent(online?.hit_rate), icon: Target,
      badge: online ? `${online.purchased_items_recommended}/${online.purchased_items} món` : undefined },
    { label: 'Đơn có món được gợi ý', value: percent(online?.order_hit_rate), icon: Crosshair,
      badge: online ? `${online.orders_with_recommended_item}/${online.orders} đơn` : undefined },
    { label: 'Gợi ý dẫn tới mua', value: percent(online?.conversion_rate), icon: Gauge,
      badge: online ? `${formatNumber(online.recommended_pairs)} cặp khách–món` : undefined },
    { label: 'Người mua nhận gợi ý', value: formatNumber(online?.buyers_reached), icon: Activity,
      badge: online ? `${formatNumber(online.impressions)} lượt hiển thị` : undefined },
  ];

  return (
    <Panel className="mb-6">
      <PanelTitle icon={Activity}>Đánh giá trên đơn mua thật của web ({online?.window_days ?? 30} ngày)</PanelTitle>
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
              <span className="w-20 shrink-0 text-right font-semibold">{d.recommended}/{d.purchased_items} món</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{MISSING} Chưa có đơn mua trên web trong khoảng thời gian này.</p>
      )}
      <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground">
        Một món đã mua được tính là "từng được gợi ý" nếu nó xuất hiện trong danh sách gợi ý của chính người mua trong {online?.attribution_days ?? 7} ngày trước khi đặt.
        Số liệu này đo trên web, tách biệt với MAP@12 offline trên dữ liệu H&M. Cam: món từng được gợi ý · xám: tổng món đã mua.
      </p>
    </Panel>
  );
}

function RunsTable({ runs }: { runs: ModelRun[] }) {
  if (runs.length === 0) return <p className="text-sm text-muted-foreground">{MISSING} Chưa có lần chạy nào được ghi nhận.</p>;
  return (
    <div className="-mx-6 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className={tableHead}>
          <tr><th>run_id</th><th>Thời gian</th><th>Subset</th><th>n_estimators</th><th>max_depth</th><th>MAP@12 (val)</th><th>Trạng thái</th></tr>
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
                <td><Badge variant={status?.tone ?? 'neutral'}>{status?.label ?? run.status}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
