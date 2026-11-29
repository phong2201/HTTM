import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, MapPin, Truck, Landmark } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { cn } from '@/app/components/ui/utils';
import { Container, PageHeader, Panel, PanelTitle } from '@/components/common/Page';
import { EmptyState, EMPTY } from '@/components/common/EmptyState';
import { Field, NativeSelect, TextArea } from '@/components/common/Field';
import { Notice } from '@/components/common/Notice';
import { ProductImage } from '@/components/common/ProductImage';
import { useLanguage } from '@/context/LanguageContext';
import { useShop } from '@/context/ShopContext';
import { apiService } from '@/services/api';
import { errorMessage, formatPrice } from '@/lib/format';

const PROVINCES: Record<string, string[]> = {
  'Hà Nội': ['Ba Đình', 'Hoàn Kiếm', 'Cầu Giấy', 'Đống Đa', 'Hai Bà Trưng'],
  'TP. Hồ Chí Minh': ['Quận 1', 'Quận 3', 'Quận 10', 'Bình Thạnh', 'Thủ Đức'],
  'Đà Nẵng': ['Hải Châu', 'Thanh Khê', 'Sơn Trà', 'Ngũ Hành Sơn'],
  'Hải Phòng': ['Hồng Bàng', 'Lê Chân', 'Ngô Quyền'],
  'Cần Thơ': ['Ninh Kiều', 'Bình Thủy', 'Cái Răng'],
};

/** Màn 08 · Thanh toán. */
export function CheckoutPage() {
  const { cartItems, cartTotal, clearCart } = useShop();
  const { tr } = useLanguage();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', district: '', paymentMethod: 'cod', note: '' });
  const idempotencyKeyRef = useRef<string>('');
  const cartSignature = cartItems.map((i) => `${i.id}:${i.quantity}`).join('|');

  // Tạo khóa idempotency mới khi nội dung giỏ thay đổi, giữ nguyên nếu người dùng bấm gửi lại do rớt mạng
  useEffect(() => {
    idempotencyKeyRef.current = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }, [cartSignature]);

  const paymentMethods = [
    { id: 'cod', icon: Truck, title: tr('Thanh toán khi nhận hàng (COD)', 'Cash on delivery (COD)'), description: tr('Thanh toán bằng tiền mặt khi nhận hàng', 'Pay in cash upon delivery') },
    { id: 'bank', icon: Landmark, title: tr('Chuyển khoản ngân hàng', 'Bank transfer'), description: tr('Chuyển khoản qua Internet Banking', 'Transfer via Internet Banking') },
  ];

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value, ...(name === 'city' ? { district: '' } : {}) }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiService.createOrder(
        cartItems.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        [form.name, form.phone, form.email, `${form.address}, ${form.district}, ${form.city}`, form.paymentMethod, form.note].join(' | '),
        idempotencyKeyRef.current,
      );
      clearCart();
      toast.success(tr('Đặt hàng thành công! Cảm ơn bạn đã mua hàng.', 'Order placed successfully! Thank you for shopping.'));
      navigate('/orders');
    } catch (err) {
      setError(errorMessage(err, tr('Không đặt được đơn hàng', 'Failed to place order')));
    } finally {
      setSubmitting(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <Container className="py-8">
        <PageHeader title={tr('Thanh toán', 'Checkout')} />
        <EmptyState {...EMPTY.cart} />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <PageHeader title={tr('Thanh toán', 'Checkout')} />
      {error && <Notice tone="destructive" className="mb-4">{error}</Notice>}

      <form onSubmit={handleSubmit} className="grid items-start gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <Panel>
            <PanelTitle icon={MapPin}>{tr('Thông tin giao hàng', 'Shipping Information')}</PanelTitle>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={tr('Họ và tên *', 'Full name *')} htmlFor="name" className="md:col-span-2">
                <Input id="name" name="name" required value={form.name} onChange={handleChange} />
              </Field>
              <Field label={tr('Số điện thoại *', 'Phone number *')} htmlFor="phone">
                <Input id="phone" name="phone" type="tel" required value={form.phone} onChange={handleChange} />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input id="email" name="email" type="email" value={form.email} onChange={handleChange} />
              </Field>
              <Field label={tr('Địa chỉ *', 'Street address *')} htmlFor="address" className="md:col-span-2">
                <Input id="address" name="address" required value={form.address} onChange={handleChange} />
              </Field>
              <Field label={tr('Tỉnh/Thành *', 'City / Province *')} htmlFor="city">
                <NativeSelect id="city" name="city" required value={form.city} onChange={handleChange}>
                  <option value="">{tr('Chọn tỉnh/thành', 'Select city/province')}</option>
                  {Object.keys(PROVINCES).map((city) => <option key={city}>{city}</option>)}
                </NativeSelect>
              </Field>
              <Field label={tr('Quận/Huyện *', 'District *')} htmlFor="district">
                <NativeSelect id="district" name="district" required value={form.district} onChange={handleChange} disabled={!form.city}>
                  <option value="">{tr('Chọn quận/huyện', 'Select district')}</option>
                  {(PROVINCES[form.city] ?? []).map((district) => <option key={district}>{district}</option>)}
                </NativeSelect>
              </Field>
              <Field label={tr('Ghi chú', 'Order note')} htmlFor="note" className="md:col-span-2">
                <TextArea id="note" name="note" rows={3} value={form.note} onChange={handleChange} />
              </Field>
            </div>
          </Panel>

          <Panel>
            <PanelTitle icon={CreditCard}>{tr('Phương thức thanh toán', 'Payment Method')}</PanelTitle>
            <div className="space-y-3">
              {paymentMethods.map(({ id, icon: Icon, title, description }) => {
                const active = form.paymentMethod === id;
                return (
                  <label key={id} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition', active ? 'border-primary bg-accent' : 'border-border-strong hover:bg-canvas')}>
                    <input type="radio" name="paymentMethod" value={id} checked={active} onChange={handleChange} className="size-4 accent-primary" />
                    <Icon className={cn('size-6', active ? 'text-primary' : 'text-muted-foreground')} />
                    <div>
                      <p className="font-semibold">{title}</p>
                      <p className="text-[13px] text-muted-foreground">{description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </Panel>
        </div>

        <Panel className="lg:sticky lg:top-24">
          <PanelTitle>{tr('Đơn hàng', 'Order summary')} ({cartItems.length} {tr('sản phẩm', cartItems.length === 1 ? 'item' : 'items')})</PanelTitle>
          <div className="mb-4 max-h-72 space-y-3 overflow-y-auto pr-1 pt-2">
            {cartItems.map((item) => (
              <div key={item.id} className="flex gap-3">
                <div className="relative shrink-0">
                  <ProductImage src={item.image} alt={item.name} className="size-16 rounded-lg" iconSize={20} />
                  <span className="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">{item.quantity}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm">{item.name}</p>
                  <p className="text-sm font-semibold text-primary">{formatPrice(item.price)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">{tr('Tạm tính', 'Subtotal')}</span><span className="font-semibold">{formatPrice(cartTotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">{tr('Phí vận chuyển', 'Shipping')}</span><span className="font-semibold text-success">{tr('Miễn phí', 'Free')}</span></div>
            <div className="flex justify-between border-t border-border pt-3 text-xl font-bold"><span>{tr('Tổng cộng', 'Total')}</span><span className="text-primary">{formatPrice(cartTotal)}</span></div>
          </div>
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={submitting}>
            {submitting ? tr('Đang đặt hàng...', 'Placing order...') : tr('Đặt hàng', 'Place order')}
          </Button>
        </Panel>
      </form>
    </Container>
  );
}
