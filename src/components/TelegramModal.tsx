import { useEffect } from 'react';
import {
  Send,
  X,
  ExternalLink,
  CheckCircle2,
  CircleOff,
  Bell,
  Sparkles,
  RefreshCw,
  Loader2,
  Unlink,
} from 'lucide-react';
import type { TelegramState, UserProfile } from '../types/order';
import { isSupabaseConfigured, TELEGRAM_BOT_USERNAME } from '../lib/supabase';

interface TelegramModalProps {
  open: boolean;
  telegram: TelegramState;
  user: UserProfile | null;
  isRefreshing: boolean;
  isSendingTest: boolean;
  onClose: () => void;
  onUpdateMock: (next: TelegramState) => void;
  onRefreshStatus: () => Promise<void> | void;
  onSendTest: () => Promise<void> | void;
  onDisconnect: () => Promise<void> | void;
}

export function TelegramModal({
  open,
  telegram,
  user,
  isRefreshing,
  isSendingTest,
  onClose,
  onUpdateMock,
  onRefreshStatus,
  onSendTest,
  onDisconnect,
}: TelegramModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  // Tự động làm mới trạng thái khi người dùng bấm Start bên Telegram rồi quay lại trình duyệt
  useEffect(() => {
    if (!open || !isSupabaseConfigured || !user) return;
    const handleFocus = () => {
      void onRefreshStatus();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [open, user, onRefreshStatus]);

  if (!open) return null;

  const deepLinkUrl =
    isSupabaseConfigured && user
      ? `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${encodeURIComponent(user.id)}`
      : `https://t.me/${TELEGRAM_BOT_USERNAME}`;

  const handleToggleMockConnection = () => {
    onUpdateMock({
      ...telegram,
      connected: !telegram.connected,
      chatId: !telegram.connected ? 'mock-chat-123456' : null,
      username: !telegram.connected ? '@shop_demo_vn' : '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="telegram-modal-title"
    >
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 animate-slide-up sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-sm shadow-sky-500/25">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h2 id="telegram-modal-title" className="text-base font-bold text-slate-900">
                Thông báo qua Telegram
              </h2>
              <p className="text-xs text-slate-500">
                Nhắc lịch gói hàng 18:00 &amp; đơn giao 08:00 tự động
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status Card */}
        <div
          className={`mt-4 rounded-xl border p-3.5 ${
            telegram.connected
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Trạng thái kết nối</span>
            {telegram.connected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã kết nối
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                <CircleOff className="h-3.5 w-3.5" />
                Chưa kết nối
              </span>
            )}
          </div>

          <div className="mt-2.5 space-y-1 text-xs text-slate-600">
            <div className="flex items-center justify-between gap-2">
              <span>Bot nhận thông báo:</span>
              <span className="font-semibold text-slate-900">@{TELEGRAM_BOT_USERNAME}</span>
            </div>
            {telegram.connected && (
              <div className="flex items-center justify-between gap-2">
                <span>Tài khoản liên kết:</span>
                <span className="truncate font-semibold text-emerald-700">
                  {telegram.username || `Chat ID: ${telegram.chatId}`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Schedule Info */}
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Bell className="h-3.5 w-3.5 text-indigo-500" />
            Lịch nhắc tự động (Giờ Việt Nam)
          </div>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
            <li className="flex items-start gap-2">
              <span className="font-bold text-slate-800">08:00 sáng:</span>
              <span>Nhắc đơn đã gói cần giao hôm nay &amp; cảnh báo đỏ đơn gấp / quá hạn.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-slate-800">18:00 tối:</span>
              <span>Nhắc chuẩn bị đóng gói các đơn giao ngày mai.</span>
            </li>
          </ul>
        </div>

        {/* Actions */}
        <div className="mt-5 space-y-2.5">
          {isSupabaseConfigured ? (
            <>
              {/* 1-Tap Deep Link Connect */}
              <a
                href={deepLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-sky-500/20 transition hover:bg-sky-600 active:scale-[0.98]"
              >
                <Send className="h-4 w-4" />
                {telegram.connected ? 'Mở lại Telegram Bot' : 'Kết nối Telegram 1 chạm'}
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>

              {!telegram.connected && (
                <p className="text-center text-[11px] leading-relaxed text-slate-500">
                  Bấm nút trên → nhấn <strong>Start</strong> trong Telegram → quay lại đây bấm{' '}
                  <strong>Làm mới trạng thái</strong>.
                </p>
              )}

              {/* Refresh Status & Send Test Message */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={() => void onRefreshStatus()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`}
                  />
                  Làm mới trạng thái
                </button>

                <button
                  type="button"
                  disabled={!telegram.connected || isSendingTest}
                  onClick={() => void onSendTest()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {isSendingTest ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Gửi tin nhắn test
                </button>
              </div>

              {telegram.connected && (
                <button
                  type="button"
                  onClick={() => void onDisconnect()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100/80 active:scale-[0.98]"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Ngắt kết nối Telegram
                </button>
              )}
            </>
          ) : (
            <>
              <a
                href={deepLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-sky-500/20 transition hover:bg-sky-600 active:scale-[0.98]"
              >
                <Send className="h-4 w-4" />
                Mở link Telegram Bot
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>

              <button
                type="button"
                onClick={handleToggleMockConnection}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition active:scale-[0.98] ${
                  telegram.connected
                    ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                {telegram.connected
                  ? 'Mô phỏng: Ngắt kết nối Telegram'
                  : 'Mô phỏng: Đánh dấu đã kết nối'}
              </button>

              <p className="text-center text-[11px] text-slate-400">
                Chế độ Demo cục bộ — Thêm biến môi trường Supabase trong <code className="font-mono">.env</code> để dùng Telegram thật.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
