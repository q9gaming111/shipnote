import { PackageCheck, Send, UserCircle2, LogIn } from 'lucide-react';
import type { TelegramState, UserProfile } from '../types/order';

interface HeaderProps {
  telegram: TelegramState;
  user: UserProfile | null;
  onOpenTelegram: () => void;
  onOpenAuth: () => void;
}

export function Header({ telegram, user, onOpenTelegram, onOpenAuth }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-5">
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/25">
            <PackageCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                ShipNote
              </span>
              <span className="hidden rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 sm:inline-block">
                Beta
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-500 sm:block">
              Quản lý đóng gói &amp; lịch giao hàng
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Telegram Mock Connection Badge */}
          <button
            type="button"
            onClick={onOpenTelegram}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.97] sm:px-3 ${
              telegram.connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80'
                : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100/80'
            }`}
          >
            {telegram.connected ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <Send className="h-3.5 w-3.5" />
                <span className="hidden xs:inline sm:inline">Đã kết nối</span>
                <span className="xs:hidden sm:hidden">TG</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Kết nối Telegram</span>
              </>
            )}
          </button>

          {/* Auth Screen Switcher */}
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97] sm:px-3"
            title={user ? `Đang đăng nhập: ${user.name}` : 'Chuyển sang màn hình Đăng nhập / Đăng ký'}
          >
            {user ? (
              <>
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                <span className="max-w-[84px] truncate sm:max-w-[120px]">{user.name}</span>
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
    </header>
  );
}
