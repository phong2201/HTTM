import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Globe } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';

export type Lang = 'vi' | 'en';

const STORAGE_KEY = 'hub_lang';

function detectInitialLang(): Lang {
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'en' || param === 'vi') {
      localStorage.setItem(STORAGE_KEY, param);
      return param;
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'vi') return stored;
  } catch {
    // ignore storage errors
  }
  return 'vi';
}

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  tr: <T extends ReactNode = string>(vi: T, en: T) => T;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: Lang = prev === 'vi' ? 'en' : 'vi';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const tr = useCallback(
    <T extends ReactNode = string>(vi: T, en: T): T => (lang === 'en' ? en : vi),
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, tr }),
    [lang, setLang, toggleLang, tr],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

/** Compact VI / EN segmented toggle pill for Header and Auth pages. */
export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang } = useLanguage();
  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border border-border bg-card p-0.5 text-xs font-bold shadow-2xs',
        className,
      )}
    >
      <Globe className="ml-1.5 mr-0.5 size-3.5 text-muted-foreground" />
      <button
        type="button"
        onClick={() => setLang('vi')}
        aria-pressed={lang === 'vi'}
        className={cn(
          'rounded-full px-2 py-1 leading-none transition-colors',
          lang === 'vi'
            ? 'bg-primary text-white shadow-2xs'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        VI
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={cn(
          'rounded-full px-2 py-1 leading-none transition-colors',
          lang === 'en'
            ? 'bg-primary text-white shadow-2xs'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        EN
      </button>
    </div>
  );
}

/* ---------- Backend text translators when displaying in English ---------- */

export function translateSegment(segment: string, lang: Lang): string {
  if (lang === 'vi') return segment;
  const map: Record<string, string> = {
    'cold start': 'Cold start',
    '1–2 giao dịch': '1–2 transactions',
    '3–10 giao dịch': '3–10 transactions',
    '>10 giao dịch': '>10 transactions',
  };
  return map[segment] ?? segment;
}

export function translateCandidateSource(source: string, lang: Lang): string {
  if (lang === 'vi') return source;
  const map: Record<string, string> = {
    'Mua lại': 'Repurchase',
    'Bán chạy tuần': 'Weekly bestsellers',
    'Bán chạy theo tuổi': 'Age-group bestsellers',
    'Cùng product_code': 'Same product_code',
    'Co-purchase': 'Co-purchase',
    'Tất cả nguồn': 'All channels',
  };
  return map[source] ?? source;
}

export function translateSplitText(text: string | null | undefined, lang: Lang): string | null | undefined {
  if (!text || lang === 'vi') return text;
  return text
    .replace(/(\d+)\s*tuần nhãn/g, '$1 label weeks')
    .replace(/feature từ (\d+) tuần trước mỗi tuần/g, 'features from $1 weeks before each week');
}

export function translateXaiFactor(
  factor: { label: string; detail: string; contribution: number; kind: string },
  lang: Lang,
): { label: string; detail: string } {
  if (lang === 'vi') return { label: factor.label, detail: factor.detail };

  let label = factor.label
    .replace('Điểm nền Random Forest', 'Random Forest Base Score')
    .replace('Cùng mẫu (khác màu)', 'Same Product Code (Variant)')
    .replace('Cùng loại & nhóm', 'Same Product Type & Index Group')
    .replace('Cùng nhóm hàng', 'Same Product Group')
    .replace('Phạt đánh giá thấp', 'Low-Rating Penalty');

  let detail = factor.detail;
  const rankMatch = detail.match(/^Xếp hạng #(\d+) trong tập ứng viên H&M của (.+)$/);
  if (rankMatch) {
    detail = `Ranked #${rankMatch[1]} in ${rankMatch[2]}'s H&M candidate pool`;
  } else if (detail.startsWith('Sản phẩm ngoài top tính sẵn đêm qua')) {
    detail = 'Outside precomputed overnight Top-N (scored via live session / bestsellers)';
  } else {
    const interMatch = detail.match(/^Tương tác với '(.+)' cách đây ([0-9.]+) ngày \(bán rã ([0-9.]+) ngày\)$/);
    if (interMatch) {
      detail = `Interacted with '${interMatch[1]}' ${interMatch[2]} days ago (half-life ${interMatch[3]} days)`;
    } else if (detail.includes('đánh giá ≤ 2 sao')) {
      detail = 'User previously rated an item with the same product_code ≤ 2 stars';
    }
  }
  return { label, detail };
}

export function translateInsightText(text: string, lang: Lang): string {
  if (lang === 'vi') return text;
  return text
    .replace(/^Tuần cuối \((.+?)\): ([\d,]+) giao dịch \(([-+\d.]+%) so với tuần trước\)\.$/, 'Last week ($1): $2 transactions ($3 vs previous week).')
    .replace(/^Nhóm mua nhiều nhất: (.+)\.$/, 'Top product groups: $1.')
    .replace(/^Tăng so với tuần trước: (.+)\.$/, 'Rising vs previous week: $1.')
    .replace(/^Giảm so với tuần trước: (.+)\.$/, 'Falling vs previous week: $1.')
    .replace(/^Tỉ lệ mua online: (.+?) · giá trung vị chuẩn hóa: (.+)\.$/, 'Online share: $1 · median normalized price: $2.')
    .replace(/^Top sản phẩm: (.+)\.$/, 'Top product types: $1.')
    .replace(/^Random Forest đạt MAP@12 = (.+?) trên validation \(([-+\d.]+%) so với baseline mạnh nhất\)\.$/, 'Random Forest achieves MAP@12 = $1 on validation ($2 vs strongest baseline).')
    .replace(/^Candidate recall đạt (.+?) — nguồn đóng góp cao nhất: (.+)\.$/, 'Candidate recall reaches $1 — top contributing channel: $2.')
    .replace(/^Cold-start \((.+?) khách\) có MAP@12 = (.+?); nhóm có lịch sử đạt tới (.+)\.$/, 'Cold-start ($1 customers) has MAP@12 = $2; active segments reach up to $3.');
}
