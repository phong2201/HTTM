import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Field, NativeSelect } from '@/components/common/Field';
import { Notice } from '@/components/common/Notice';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import type { RegisterData } from '@/services/api';
import { errorMessage } from '@/lib/format';

/** Màn 02 · Đăng ký. */
export function RegisterPage() {
  const [form, setForm] = useState<RegisterData>({ username: '', email: '', password: '', gender: '', age: undefined });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { register } = useAuth();
  const { tr } = useLanguage();
  const navigate = useNavigate();

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: name === 'age' ? (value ? Number(value) : undefined) : value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (form.password.length < 6) return setError(tr('Mật khẩu phải có ít nhất 6 ký tự.', 'Password must be at least 6 characters.'));
    if (form.password !== confirmPassword) return setError(tr('Mật khẩu xác nhận không khớp.', 'Passwords do not match.'));

    setSubmitting(true);
    setError('');
    try {
      await register({ ...form, gender: form.gender || undefined });
      navigate('/login', { state: { registered: true } });
    } catch (err) {
      setError(errorMessage(err, tr('Đăng ký thất bại', 'Registration failed')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={tr('Đăng Ký', 'Create Account')}
      description={tr('Tạo tài khoản mới để bắt đầu', 'Sign up as a Buyer to start shopping')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Notice tone="destructive">{error}</Notice>}

        <Field label={tr('Tên Đăng Nhập', 'Username')} htmlFor="username">
          <Input id="username" name="username" placeholder={tr('Chọn tên đăng nhập', 'Choose a username')} value={form.username} onChange={handleChange} disabled={submitting} required />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" placeholder="your@email.com" value={form.email} onChange={handleChange} disabled={submitting} required />
        </Field>
        <Field label={tr('Mật Khẩu', 'Password')} htmlFor="password">
          <Input id="password" name="password" type="password" placeholder={tr('Ít nhất 6 ký tự', 'At least 6 characters')} value={form.password} onChange={handleChange} disabled={submitting} required />
        </Field>
        <Field label={tr('Xác Nhận Mật Khẩu', 'Confirm Password')} htmlFor="confirmPassword">
          <Input id="confirmPassword" type="password" placeholder={tr('Nhập lại mật khẩu', 'Re-enter password')} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={submitting} required />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={tr('Giới Tính', 'Gender')} htmlFor="gender">
            <NativeSelect id="gender" name="gender" value={form.gender} onChange={handleChange} disabled={submitting}>
              <option value="">{tr('Chọn', 'Select')}</option>
              <option value="male">{tr('Nam', 'Male')}</option>
              <option value="female">{tr('Nữ', 'Female')}</option>
              <option value="other">{tr('Khác', 'Other')}</option>
            </NativeSelect>
          </Field>
          <Field label={tr('Tuổi', 'Age')} htmlFor="age">
            <Input id="age" name="age" type="number" min={1} max={120} placeholder="25" value={form.age ?? ''} onChange={handleChange} disabled={submitting} />
          </Field>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? tr('Đang đăng ký...', 'Creating account...') : tr('Đăng Ký', 'Register')}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {tr('Đã có tài khoản?', 'Already have an account?')}{' '}
          <Link to="/login" className="font-bold text-primary hover:underline">{tr('Đăng nhập', 'Sign in')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
