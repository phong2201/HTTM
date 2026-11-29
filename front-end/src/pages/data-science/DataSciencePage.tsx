import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, ArrowRight, Brain, Database, Sparkles, Target, TrendingUp } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { Badge } from '@/app/components/ui/badge';
import { Container, PageHeader, Panel, PanelTitle } from '@/components/common/Page';
import { translateInsightText, useLanguage } from '@/context/LanguageContext';
import { apiService, type Insights } from '@/services/api';

interface Figure { title: string; src: string }

/** "3_1_2_missing_value_analysis.png" → "3.1.2 · Missing value analysis", sắp theo số mục. */
function toFigures(images: Record<string, string>): Figure[] {
  return Object.entries(images)
    .map(([path, src]) => {
      const file = path.split('/').pop()!.replace(/\.png$/, '');
      const match = file.match(/^(\d+)_(\d+)_(\d+)_(.+)$/);
      const order = match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 0];
      const name = (match?.[4] ?? file).replace(/_/g, ' ');
      return { order, title: `${order.join('.')} · ${name.charAt(0).toUpperCase()}${name.slice(1)}`, src };
    })
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1] || a.order[2] - b.order[2])
    .map(({ title, src }) => ({ title, src }));
}

const fromApi = (items: Array<{ file: string; url: string }>) => toFigures(Object.fromEntries(items.map((i) => [i.file, i.url])));

/** Màn 15 · Data Science · EDA & tiền xử lý. */
export function DataSciencePage() {
  const { lang, tr } = useLanguage();
  const [reports, setReports] = useState({ source: '', original: [] as Figure[], normalized: [] as Figure[] });
  const [reportsLoading, setReportsLoading] = useState(true);
  const [insights, setInsights] = useState<Insights | null>(null);

  useEffect(() => {
    apiService.getEdaReports()
      .then((data) => {
        if (data.run_id && data.original.length + data.normalized.length > 0) {
          setReports({ source: data.run_id, original: fromApi(data.original), normalized: fromApi(data.normalized) });
        }
      })
      .catch(() => undefined) // chưa có run → hiện trạng thái trống
      .finally(() => setReportsLoading(false));
    apiService.getInsights().then(setInsights).catch(() => setInsights(null));
  }, []);

  return (
    <Container className="py-8">
      <PageHeader
        icon={Brain}
        title="Data Science & Analytics"
        description={
          <>
            {tr('EDA & tiền xử lý dữ liệu · báo cáo', 'EDA & data preprocessing · report')}{' '}
            <code className="rounded bg-accent px-1.5 py-0.5 text-[13px] font-semibold text-primary">
              {reports.source || tr('chưa có run', 'no run yet')}
            </code>
          </>
        }
        actions={
          <Button asChild>
            <Link to="/data-science/schedule">
              <AlarmClock /> {tr('Cấu hình & Train AI', 'Configure & Train AI')} <ArrowRight />
            </Link>
          </Button>
        }
      />

      <div className="mb-8 grid items-start gap-6 lg:grid-cols-2">
        <FigurePanel icon={Database} title={tr('Original · dữ liệu gốc', 'Original · Raw dataset')} figures={reports.original} loading={reportsLoading} />
        <FigurePanel icon={Sparkles} title={tr('Normalized · sau tiền xử lý', 'Normalized · After preprocessing')} figures={reports.normalized} loading={reportsLoading} />
      </div>

      {/* Nhận xét do backend ghép từ số liệu của run — không viết tay */}
      <div className="grid items-start gap-6 md:grid-cols-2">
        {[
          { icon: TrendingUp, title: tr('Xu hướng sản phẩm', 'Product trends'), items: insights?.trend },
          { icon: Target, title: tr('Tối ưu hóa gợi ý', 'Recommendation optimization'), items: insights?.optimization },
        ].map(({ icon: Icon, title, items }) => (
          <Panel key={title} className="relative overflow-hidden border-l-4 border-l-primary">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon className="size-5" />
              </span>
              <h3 className="text-lg font-bold tracking-tight">{title}</h3>
            </div>
            {items?.length ? (
              <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-foreground/85 marker:text-primary">
                {items.map((item) => <li key={item}>{translateInsightText(item, lang)}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {tr('Chưa có kết quả pipeline — bấm Cấu hình & Train AI.', 'No pipeline output yet — click Configure & Train AI.')}
              </p>
            )}
            {insights?.run_id && <p className="mt-4 text-xs font-medium text-faint">{tr('Nguồn', 'Source')}: {insights.run_id}</p>}
          </Panel>
        ))}
      </div>
    </Container>
  );
}

function FigurePanel({ icon, title, figures, loading }: { icon: typeof Brain; title: string; figures: Figure[]; loading: boolean }) {
  const { tr } = useLanguage();
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  return (
    <Panel>
      <PanelTitle icon={icon} aside={<Badge variant="neutral">{loading ? '5' : figures.length} {tr('hình', figures.length === 1 ? 'chart' : 'charts')}</Badge>}>{title}</PanelTitle>
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }, (_, idx) => (
            <div key={idx} className="overflow-hidden rounded-xl border border-border/90 bg-card">
              <div className="h-9 border-b border-border bg-muted/50 px-3.5 py-2">
                <div className="h-4 w-44 animate-pulse rounded bg-muted" />
              </div>
              <div className="aspect-[16/9] w-full animate-pulse bg-muted/30" />
            </div>
          ))}
        </div>
      ) : figures.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {tr('Chưa có báo cáo — bấm Cấu hình & Train AI để sinh.', 'No report charts yet — click Configure & Train AI to generate.')}
        </p>
      ) : (
        <div className="space-y-4">
          {figures.map((figure) => (
            <figure
              key={figure.src}
              className="group overflow-hidden rounded-xl border border-border/90 bg-card transition-all duration-200 hover:border-primary/30 hover:shadow-md"
            >
              <figcaption className="flex items-center justify-between border-b border-border bg-muted/50 px-3.5 py-2 text-[13px] font-bold tracking-tight">
                <span>{figure.title}</span>
              </figcaption>
              {failed[figure.src] ? (
                <div className="flex min-h-40 items-center justify-center bg-img-ph p-4 text-sm text-muted-foreground">{tr('Không tải được ảnh', 'Failed to load image')}</div>
              ) : (
                <div className="aspect-[16/9] w-full bg-muted/20">
                  <img
                    src={figure.src}
                    alt={figure.title}
                    loading="lazy"
                    className="block h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                    onError={() => setFailed((prev) => ({ ...prev, [figure.src]: true }))}
                  />
                </div>
              )}
            </figure>
          ))}
        </div>
      )}
    </Panel>
  );
}
