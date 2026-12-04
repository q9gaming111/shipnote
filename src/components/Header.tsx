import {
  PackageCheck,
  Send,
  UserCircle2,
  LogIn,
  Plus,
  BarChart3,
  ClipboardList,
} from 'lucide-react';
import type { TelegramState, UserProfile } from '../types/order';

export type MainScreen = 'dashboard' | 'report';

interface HeaderProps {
  activeScreen: MainScreen;
  onChangeScreen: (screen: MainScreen) => void;
  telegram: TelegramState;
  user: UserProfile | null;
  onOpenTelegram: () => void;
  onOpenAuth: () => void;
  onAddOrder: () => void;
}

export function Header({
  activeScreen,
  onChangeScreen,
  telegram,
  user,
  onOpenTelegram,
  onOpenAuth,
  onAddOrder,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:h-15 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Desktop Nav */}
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={() => onChangeScreen('dashboard')}
            className="flex shrink-0 items-center gap-2 text-left sm:gap-2.5"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <PackageCheck className="h-4.5 w-4.5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              ShipNote
            </span>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 md:flex"
          >
            <button
              type="button"
              onClick={() => onChangeScreen('dashboard')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeScreen === 'dashboard'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Đơn hàng
            </button>
            <button
              type="button"
              onClick={() => onChangeScreen('report')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeScreen === 'report'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Báo cáo
            </button>
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Desktop Primary Add Order CTA */}
          <button
            type="button"
            onClick={onAddOrder}
            className="hidden items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            Thêm đơn
          </button>

          {/* Telegram Status Badge */}
          <button
            type="button"
            onClick={onOpenTelegram}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors sm:px-3 ${
              telegram.connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {telegram.connected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <Send className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Telegram</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5 text-sky-600" />
                <span className="hidden sm:inline">Kết nối Telegram</span>
                <span className="sm:hidden">TG</span>
              </>
            )}
          </button>

          {/* Auth Screen Switcher */}
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:px-3"
            title={user ? `Đang đăng nhập: ${user.name}` : 'Đăng nhập / Đăng ký'}
          >
            {user ? (
              <>
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                <span className="max-w-[90px] truncate sm:max-w-[140px]">{user.name}</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">Đăng nhập</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Sub-Bar */}
      <nav
        aria-label="Điều hướng di động"
        className="grid grid-cols-2 gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-1.5 md:hidden"
      >
        <button
          type="button"
          onClick={() => onChangeScreen('dashboard')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            activeScreen === 'dashboard'
              ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          Đơn hàng
        </button>
        <button
          type="button"
          onClick={() => onChangeScreen('report')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            activeScreen === 'report'
              ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Báo cáo
        </button>
      </nav>
    </header>
  );
}
