import { useState, type FormEvent } from 'react';
import {
  PackageCheck,
  Mail,
  Lock,
  Store,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  LogOut,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Database,
} from 'lucide-react';
import type { UserProfile } from '../types/order';
import { isSupabaseConfigured } from '../lib/supabase';
import { authService } from '../services/authService';

interface AuthViewProps {
  currentUser: UserProfile | null;
  onLoginSuccess: (user: UserProfile) => void;
  onLogout: () => Promise<void> | void;
  onSkipToDemo: () => void;
}

export function AuthView({
  currentUser,
  onLoginSuccess,
  onLogout,
  onSkipToDemo,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState(currentUser?.shopName || '');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const canReturnToDashboard = !isSupabaseConfigured || Boolean(currentUser);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError(
        isSupabaseConfigured
          ? 'Vui lòng nhập địa chỉ email.'
          : 'Vui lòng nhập email hoặc số điện thoại.'
      );
      return;
    }

    const minLen = isSupabaseConfigured ? 6 : 4;
    if (password.length < minLen) {
      setError(`Mật khẩu cần ít nhất ${minLen} ký tự.`);
      return;
    }

    setError('');
    setInfoMessage('');

    // Fallback demo mode khi chưa cấu hình .env
    if (!isSupabaseConfigured) {
      const displayName =
        mode === 'register' && shopName.trim()
          ? shopName.trim()
          : trimmedEmail.includes('@')
            ? trimmedEmail.split('@')[0]
            : trimmedEmail;

      onLoginSuccess({
        id: 'demo-local-user',
        name: displayName,
        email: trimmedEmail,
        shopName: shopName.trim() || undefined,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const profile = await authService.signIn(trimmedEmail, password);
        onLoginSuccess(profile);
      } else {
        const result = await authService.signUp(trimmedEmail, password, shopName);
        if (result.needsEmailConfirmation) {
          setInfoMessage(
            'Đăng ký thành công! Vui lòng mở hộp thư email (kể cả mục Spam) để xác nhận tài khoản rồi đăng nhập.'
          );
          setMode('login');
          setPassword('');
        } else if (result.user) {
          onLoginSuccess(result.user);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogoutClick = async () => {
    setIsSubmitting(true);
    setError('');
    try {
      await onLogout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng xuất.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-indigo-50/70 via-slate-50 to-slate-100 px-4 py-8">
      <div className="w-full max-w-md">
        {/* Back button (only when allowed to enter dashboard) */}
        {canReturnToDashboard && (
          <button
            type="button"
            onClick={onSkipToDemo}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại bảng điều khiển
          </button>
        )}

        {/* Main Auth Card */}
        <div className="rounded-3xl bg-white p-6 shadow-xl shadow-slate-200/70 ring-1 ring-slate-200/80 sm:p-8">
          {/* Brand */}
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/25">
              <PackageCheck className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              ShipNote
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Quản lý đóng gói &amp; lịch giao hàng siêu gọn cho chủ shop
            </p>
          </div>

          {/* Already Logged In Banner */}
          {currentUser && (
            <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-emerald-800">
                  Đang đăng nhập: {currentUser.name}
                </p>
                <p className="truncate text-emerald-700/80">{currentUser.email}</p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleLogoutClick}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMessage('');
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfoMessage('');
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Đăng ký
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Tên Shop của bạn
                </label>
                <div className="relative">
                  <Store className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="VD: Tiệm Hạt Nhà Mây"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isSupabaseConfigured ? 'Địa chỉ Email' : 'Email hoặc Số điện thoại'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={isSupabaseConfigured ? 'email' : 'text'}
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="shop@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isSupabaseConfigured ? 'Tối thiểu 6 ký tự...' : 'Nhập mật khẩu...'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-10 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {infoMessage && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{infoMessage}</span>
              </div>
            )}

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                <>
                  {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản mới'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Fallback Demo Button ONLY when Supabase env is not configured */}
          {!isSupabaseConfigured ? (
            <>
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">hoặc</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={onSkipToDemo}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100/80 active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4" />
                Vào dùng thử ngay (Chế độ Demo)
              </button>

              <p className="mt-4 text-center text-[11px] text-slate-400">
                Chưa cấu hình <code className="font-mono">.env</code> Supabase — đang chạy dữ liệu mẫu cục bộ.
              </p>
            </>
          ) : (
            <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
              <Database className="h-3.5 w-3.5 text-emerald-500" />
              Đồng bộ an toàn qua Supabase Auth &amp; Row Level Security
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
