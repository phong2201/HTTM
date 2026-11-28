import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Field } from '@/components/common/Field';
import { Notice } from '@/components/common/Notice';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { homeOf } from '@/config/roles';
import { errorMessage } from '@/lib/format';

/** Màn 01 · Đăng nhập. */
export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const { tr } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const registered = (location.state as { registered?: boolean } | null)?.registered;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const user = await login(username, password);
      navigate(homeOf(user.role_id), { replace: true });
    } catch (err) {
      setError(errorMessage(err, tr('Đăng nhập thất bại', 'Sign in failed')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={tr('Đăng Nhập', 'Sign In')}
      description={tr('Nhập thông tin tài khoản để tiếp tục', 'Enter your account credentials to continue')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {registered && !error && (
          <Notice tone="success">{tr('Đăng ký thành công! Vui lòng đăng nhập.', 'Registration successful! Please sign in.')}</Notice>
        )}
        {error && <Notice tone="destructive">{error}</Notice>}

        <Field label={tr('Tên Đăng Nhập', 'Username')} htmlFor="username">
          <Input
            id="username"
            placeholder={tr('Nhập tên đăng nhập', 'Enter username')}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={submitting}
            required
          />
        </Field>
        <Field label={tr('Mật Khẩu', 'Password')} htmlFor="password">
          <Input
            id="password"
            type="password"
            placeholder={tr('Nhập mật khẩu', 'Enter password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
            required
          />
        </Field>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? tr('Đang đăng nhập...', 'Signing in...') : tr('Đăng Nhập', 'Sign In')}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {tr('Chưa có tài khoản?', "Don't have an account?")}{' '}
          <Link to="/register" className="font-bold text-primary hover:underline">
            {tr('Đăng ký ngay', 'Register now')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
