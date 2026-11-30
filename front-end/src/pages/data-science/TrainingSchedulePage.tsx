import { useCallback, useEffect, useState } from 'react';
import { AlarmClock, Check, Cloud, Loader2, Play, Save, Settings2, TreePine, TriangleAlert, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Switch } from '@/app/components/ui/switch';
import { cn } from '@/app/components/ui/utils';
import { Container, PageHeader, Panel, PanelTitle } from '@/components/common/Page';
import { Field, NativeSelect } from '@/components/common/Field';
import { Notice } from '@/components/common/Notice';
import { useLanguage } from '@/context/LanguageContext';
import { apiService, type TrainingConfig, type TrainingStatus } from '@/services/api';
import { errorMessage, formatDateTime, MISSING } from '@/lib/format';

const STEPS = [
  { vi: 'Chọn subset & chia theo thời gian', en: 'Select subset & temporal split' },
  { vi: 'Sinh ứng viên', en: 'Generate candidates' },
  { vi: 'Tạo feature', en: 'Build 32 features' },
  { vi: 'Huấn luyện Random Forest', en: 'Train Random Forest' },
  { vi: 'Đánh giá vs baseline', en: 'Evaluate vs baselines' },
  { vi: 'Ghi bảng Recommendations', en: 'Import into Recommendations' },
];

/** Giá trị khởi tạo form cấu hình (tham số đầu vào, không phải số liệu) — bị ghi đè bởi API nếu có. */
const DEFAULT_CONFIG: TrainingConfig = {
  schedule_enabled: true,
  schedule_time: '02:00',
  runner: 'kaggle',
  subset: 'full',
  customer_frac: 1,
  top_n: 12,
  weeks: 16,
  train_weeks: 6,
  candidates_per_customer: 100,
  neg_pos_ratio: 5,
  n_estimators: 200,
  max_depth: 12,
  min_samples_leaf: 5,
  catalog_size: 10000,
};

const STATE_LABELS: Record<string, { vi: string; en: string }> = {
  idle: { vi: 'Chưa chạy', en: 'Idle' },
  running: { vi: 'Đang chạy', en: 'Running' },
  done: { vi: 'Hoàn tất', en: 'Completed' },
  failed: { vi: 'Lỗi', en: 'Failed' },
};

const RF_FIELDS: Array<{ key: keyof TrainingConfig; vi: string; en: string; step?: string }> = [
  { key: 'weeks', vi: 'Số tuần dữ liệu', en: 'History window (weeks)' },
  { key: 'train_weeks', vi: 'Số tuần nhãn train', en: 'Training label weeks' },
  { key: 'candidates_per_customer', vi: 'Số ứng viên/khách', en: 'Candidates per customer' },
  { key: 'neg_pos_ratio', vi: 'Tỉ lệ dương:âm (1:x)', en: 'Negative ratio (1:x)', step: 'any' },
  { key: 'n_estimators', vi: 'n_estimators', en: 'n_estimators' },
  { key: 'max_depth', vi: 'max_depth', en: 'max_depth' },
  { key: 'min_samples_leaf', vi: 'min_samples_leaf', en: 'min_samples_leaf' },
  { key: 'catalog_size', vi: 'Số sản phẩm lên web', en: 'Web catalogue size' },
];

function nextRunAt(time: string, locale: string): string {
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return MISSING;
  const next = new Date();
  next.setHours(h, m, 0, 0);
  if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
  return next.toLocaleString(locale);
}

/** Màn 17 · Lịch chạy & huấn luyện. */
export function TrainingSchedulePage() {
  const { lang, tr } = useLanguage();
  const [config, setConfig] = useState<TrainingConfig>(DEFAULT_CONFIG);
  const [status, setStatus] = useState<TrainingStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [busy, setBusy] = useState<'save' | 'train' | null>(null);

  const loadStatus = useCallback((withConfig = false) => {
    apiService.getTrainingStatus()
      .then((data) => {
        setStatus(data);
        setStatusError('');
        if (withConfig && data.config) setConfig((prev) => ({ ...prev, ...data.config }));
      })
      .catch((err) => setStatusError(errorMessage(err, tr('Không lấy được trạng thái huấn luyện', 'Failed to load training status'))));
  }, [tr]);

  useEffect(() => loadStatus(true), [loadStatus]);

  // Đang chạy → hỏi lại trạng thái mỗi 5 giây
  const isRunning = status?.state === 'running';
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => loadStatus(), 5000);
    return () => window.clearInterval(timer);
  }, [isRunning, loadStatus]);

  const run = async (kind: 'save' | 'train') => {
    setBusy(kind);
    try {
      if (kind === 'save') {
        await apiService.saveTrainingConfig(config);
        toast.success(tr('Đã lưu cấu hình', 'Configuration saved'));
      } else {
        await apiService.saveTrainingConfig(config);
        const response = await apiService.triggerAITraining();
        toast.success(response.message || tr('Đã kích hoạt huấn luyện', 'Training triggered'));
        loadStatus();
      }
    } catch (err) {
      toast.error(errorMessage(err, kind === 'save' ? tr('Không lưu được cấu hình', 'Failed to save configuration') : tr('Không kích hoạt được training', 'Failed to trigger training')));
    } finally {
      setBusy(null);
    }
  };

  const resolve = async (action: 'overwrite' | 'keep') => {
    try {
      const response = await apiService.resolveTrainingException(action);
      toast.success(response.message);
      loadStatus();
    } catch (err) {
      toast.error(errorMessage(err, tr('Không xử lý được ngoại lệ', 'Failed to resolve exception')));
    }
  };

  const setNumber = (key: keyof TrainingConfig, value: string) => setConfig((prev) => ({ ...prev, [key]: value === '' ? '' : Number(value) }));

  const done = Math.max(0, Math.min(STEPS.length, status?.completed_steps ?? 0));
  const running = isRunning;
  const exceptions = status?.exceptions;
  const stateLabel = status?.state && STATE_LABELS[status.state] ? STATE_LABELS[status.state][lang] : MISSING;

  return (
    <Container className="py-8">
      <PageHeader
        icon={AlarmClock}
        title={tr('Lịch chạy & huấn luyện', 'Training Schedule & Pipeline')}
        description={tr('Gợi ý được tính sẵn và ghi vào bảng Recommendations', 'Recommendations are precomputed offline and imported into user_recommendations')}
        actions={
          <>
            <Button variant="outline" onClick={() => run('save')} disabled={busy !== null}>
              <Save /> {tr('Lưu cấu hình', 'Save config')}
            </Button>
            <Button onClick={() => run('train')} disabled={busy !== null || running}>
              <Play /> {busy === 'train' ? tr('Đang kích hoạt...', 'Triggering...') : 'Train AI'}
            </Button>
          </>
        }
      />
      {statusError && <Notice tone="warning" className="mb-5">{tr('Không lấy được trạng thái huấn luyện', 'Unable to load training status')}: {statusError}.</Notice>}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Panel>
            <PanelTitle icon={AlarmClock}>{tr('Lịch tự động', 'Automatic Schedule')}</PanelTitle>
            <label className="mb-5 flex items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3">
              <span className="text-sm font-semibold">
                {tr(`Chạy mỗi ngày lúc ${config.schedule_time}`, `Run daily at ${config.schedule_time}`)}
              </span>
              <Switch checked={config.schedule_enabled} onCheckedChange={(checked) => setConfig((prev) => ({ ...prev, schedule_enabled: checked }))} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={tr('Giờ chạy', 'Run time')} htmlFor="schedule_time">
                <Input id="schedule_time" type="time" value={config.schedule_time} onChange={(e) => setConfig((prev) => ({ ...prev, schedule_time: e.target.value }))} />
              </Field>
              <Field label={tr('Lần chạy kế tiếp', 'Next scheduled run')}>
                <p className="flex h-10 items-center text-sm font-semibold">
                  {config.schedule_enabled
                    ? (status?.next_run ? formatDateTime(status.next_run) : nextRunAt(config.schedule_time, lang === 'en' ? 'en-US' : 'vi-VN'))
                    : MISSING}
                </p>
              </Field>
              <Field label="Top n" htmlFor="top_n">
                <Input id="top_n" type="number" min={1} max={50} value={config.top_n} onChange={(e) => setNumber('top_n', e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel>
            <PanelTitle icon={Cloud}>{tr('Nơi chạy & dữ liệu', 'Execution Target & Data')}</PanelTitle>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={tr('Chạy trên', 'Runner')} htmlFor="runner">
                <NativeSelect id="runner" value={config.runner} onChange={(e) => setConfig((prev) => ({ ...prev, runner: e.target.value as TrainingConfig['runner'] }))}>
                  <option value="kaggle">Kaggle</option>
                  <option value="local">{tr('Máy local', 'Local machine')}</option>
                </NativeSelect>
              </Field>
              <Field label={tr('Dữ liệu', 'Subset')} htmlFor="subset">
                <NativeSelect
                  id="subset"
                  value={config.subset}
                  onChange={(e) => {
                    const nextSubset = e.target.value as TrainingConfig['subset'];
                    setConfig((prev) => ({
                      ...prev,
                      subset: nextSubset,
                      customer_frac: nextSubset === 'full' ? 1 : (prev.customer_frac >= 1 ? 0.1 : prev.customer_frac),
                    }));
                  }}
                >
                  <option value="sample">{tr('Lấy mẫu khách', 'Sample customers')}</option>
                  <option value="full">{tr('Toàn bộ khách', 'Full customers')}</option>
                </NativeSelect>
              </Field>
              <Field label={tr('Tỉ lệ mẫu (0–1)', 'Sample ratio (0–1)')} htmlFor="customer_frac">
                <Input
                  id="customer_frac"
                  type="number"
                  min={0.01}
                  max={1}
                  step={0.01}
                  disabled={config.subset === 'full'}
                  value={config.subset === 'full' ? 1 : config.customer_frac}
                  onChange={(e) => setNumber('customer_frac', e.target.value)}
                />
              </Field>
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground">
              {config.runner === 'kaggle'
                ? tr(
                    'Backend đẩy script lên Kaggle (dataset H&M gắn sẵn), chờ chạy xong rồi tải kết quả về. Cần kaggle.json trên máy chạy backend.',
                    'The backend pushes the script to Kaggle (H&M dataset attached), polls until complete, and downloads the outputs. Requires kaggle.json on the backend host.',
                  )
                : tr(
                    'Chạy ngay trên máy chạy backend, đọc dữ liệu ở data/hm.',
                    'Runs directly on the backend host using local CSV files under data/hm/.',
                  )}
            </p>
          </Panel>

          <Panel>
            <PanelTitle icon={TreePine}>{tr('Cấu hình Random Forest', 'Random Forest Configuration')}</PanelTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              {RF_FIELDS.map(({ key, vi, en, step }) => (
                <Field key={key} label={lang === 'en' ? en : vi} htmlFor={key}>
                  <Input id={key} type="number" min={0} step={step} value={config[key] as number} onChange={(e) => setNumber(key, e.target.value)} />
                </Field>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <PanelTitle
              icon={Workflow}
              aside={
                running
                  ? <Badge variant="info">{tr('Đang chạy', 'Running')}</Badge>
                  : <Badge variant={status?.state === 'failed' ? 'danger' : status?.state === 'done' ? 'success' : 'neutral'}>{stateLabel}</Badge>
              }
            >
              {tr('Tiến trình', 'Progress')} · {status?.run_id ?? 'run_—'}
            </PanelTitle>
            <ol className="mb-5 space-y-3">
              {STEPS.map((step, i) => {
                const state = i < done ? 'done' : i === done && running ? 'running' : 'waiting';
                return (
                  <li key={step.en} className="flex items-center gap-3 text-sm">
                    <span className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      state === 'done' && 'bg-success text-white',
                      state === 'running' && 'bg-primary text-white',
                      state === 'waiting' && 'bg-muted text-faint',
                    )}>
                      {state === 'done' ? <Check className="size-4" /> : state === 'running' ? <Loader2 className="size-4 animate-spin" /> : i + 1}
                    </span>
                    <span className={cn(state === 'waiting' ? 'text-muted-foreground' : 'font-semibold')}>{step[lang]}</span>
                  </li>
                );
              })}
            </ol>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full transition-[width]" style={{ width: `${(done / STEPS.length) * 100}%`, background: 'linear-gradient(90deg, #E8112D, #FF7A3D)' }} />
            </div>
            <div className="mt-2 flex justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {running && status?.current_step
                  ? `${status.current_step}${status.runner === 'kaggle' ? ' · Kaggle' : ''}`
                  : status?.active_run_id
                    ? `${tr('Đang dùng', 'Active run')}: ${status.active_run_id}`
                    : ''}
              </span>
              <span>{status ? `${done}/${STEPS.length} ${tr('bước', 'steps')}` : MISSING}</span>
            </div>
          </Panel>

          <Panel>
            <PanelTitle icon={TriangleAlert}>{tr('Ngoại lệ', 'Safety Gate & Exceptions')}</PanelTitle>
            {!exceptions?.worse_than_baseline && !exceptions?.data_error ? (
              <p className="text-sm text-muted-foreground">
                {tr('Không có ngoại lệ ở lần chạy gần nhất.', 'No exceptions reported on the latest run.')}
              </p>
            ) : (
              <div className="space-y-3">
                {exceptions.worse_than_baseline && (
                  <Notice tone="warning" title={tr('Metrics kém hơn baseline', 'Metrics worse than baseline')}>
                    {tr('Kết quả mới chưa được ghi vào bảng Recommendations.', 'The new model has not been imported into user_recommendations.')}
                  </Notice>
                )}
                {exceptions.data_error && <Notice tone="destructive" title={tr('Dữ liệu lỗi', 'Data error')}>{exceptions.data_error}</Notice>}
                <div className="flex gap-2 pt-1">
                  {exceptions.worse_than_baseline ? (
                    <>
                      <Button variant="danger" onClick={() => resolve('overwrite')}><Settings2 /> {tr('Vẫn ghi đè', 'Overwrite Anyway')}</Button>
                      <Button variant="outline" onClick={() => resolve('keep')}>{tr('Giữ bản cũ', 'Keep Current')}</Button>
                    </>
                  ) : (
                    <Button variant="outline" onClick={() => resolve('keep')}>{tr('Bỏ qua · giữ bản hiện tại', 'Dismiss · Keep Current')}</Button>
                  )}
                </div>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </Container>
  );
}
