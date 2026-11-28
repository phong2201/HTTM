import type { ReactNode } from 'react';
import { HeartOff, PackageSearch, PackageX, ShieldOff, ShoppingCart, Sparkles, type LucideIcon } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { useLanguage, type Lang } from '@/context/LanguageContext';

export interface EmptyDef {
  icon: LucideIcon;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
}

/** Câu chữ cố định theo màn 10 · Trạng thái rỗng & lỗi (song ngữ VI / EN). */
export const EMPTY = {
  products: {
    icon: PackageSearch,
    title: 'Chưa có sản phẩm',
    titleEn: 'No products found',
    description: 'Không tìm thấy sản phẩm phù hợp. Thử đổi bộ lọc hoặc kiểm tra dữ liệu backend.',
    descriptionEn: 'No matching products found. Try changing filters or checking backend data.',
  },
  wishlist: {
    icon: HeartOff,
    title: 'Wishlist trống',
    titleEn: 'Wishlist is empty',
    description: 'Bấm ♥ trên sản phẩm để lưu lại những món bạn thích.',
    descriptionEn: 'Click ♥ on any product to save items you like.',
  },
  orders: {
    icon: PackageX,
    title: 'Chưa có đơn hàng',
    titleEn: 'No orders yet',
    description: 'Các đơn bạn đặt qua thanh toán sẽ hiển thị ở đây.',
    descriptionEn: 'Orders you place at checkout will appear here.',
  },
  cart: {
    icon: ShoppingCart,
    title: 'Giỏ hàng trống',
    titleEn: 'Cart is empty',
    description: 'Thêm sản phẩm vào giỏ để bắt đầu thanh toán.',
    descriptionEn: 'Add products to your cart to begin checkout.',
  },
  coldStart: {
    icon: Sparkles,
    title: 'Chưa có lịch sử mua (cold start)',
    titleEn: 'No purchase history (cold start)',
    description: 'Bạn chưa có lịch sử mua — đang hiển thị sản phẩm bán chạy.',
    descriptionEn: 'No purchase history yet — displaying weekly bestsellers.',
  },
  forbidden: {
    icon: ShieldOff,
    title: 'Không có quyền truy cập',
    titleEn: 'Access denied',
    description: 'Tài khoản của bạn không có quyền xem trang này.',
    descriptionEn: 'Your account does not have permission to view this page.',
  },
} satisfies Record<string, EmptyDef>;

export function emptyOf(def: EmptyDef, lang: Lang) {
  return {
    icon: def.icon,
    title: lang === 'en' ? def.titleEn : def.title,
    description: lang === 'en' ? def.descriptionEn : def.description,
  };
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  titleEn?: string;
  description?: string;
  descriptionEn?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, titleEn, description, descriptionEn, action, className }: EmptyStateProps) {
  const { lang } = useLanguage();
  const displayTitle = lang === 'en' && titleEn ? titleEn : title;
  const displayDesc = lang === 'en' && descriptionEn ? descriptionEn : description;
  return (
    <div className={cn('flex min-h-[280px] flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-border-strong bg-card p-8 text-center', className)}>
      <Icon className="mb-2 size-10 text-faint" strokeWidth={1.5} />
      <h3 className="text-[17px] font-bold">{displayTitle}</h3>
      {displayDesc && <p className="max-w-md text-[13px] text-muted-foreground">{displayDesc}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
