import { useEffect, useRef, useState } from 'react';
import {
  Phone,
  MapPin,
  Copy,
  CheckCircle2,
  MoreVertical,
  Pencil,
  Trash2,
  Clock,
  Package,
  RotateCcw,
  AlertCircle,
  CreditCard,
} from 'lucide-react';
import type { Order, OrderVisualStatus } from '../types/order';
import { formatVietnameseDate, getOrderVisualStatus } from '../utils/date';
import { formatVND } from '../utils/format';

interface OrderCardProps {
  order: Order;
  todayStr: string;
  onTogglePacked: (order: Order) => void;
  onSetDelivered: (order: Order, isDelivered: boolean) => void;
  onCopyShipper: (order: Order) => void;
  onEdit: (order: Order) => void;
  onDelete: (order: Order) => void;
}

const STATUS_META: Record<
  OrderVisualStatus,
  {
    label: string;
    accentBar: string;
    cardBorder: string;
    badge: string;
    isAlert?: boolean;
  }
> = {
  overdue: {
    label: 'Quá hạn',
    accentBar: 'bg-red-500',
    cardBorder: 'border-red-200/90 bg-red-50/20',
    badge: 'bg-red-100 text-red-700',
    isAlert: true,
  },
  urgent: {
    label: 'Đơn gấp • Chưa gói',
    accentBar: 'bg-red-500',
    cardBorder: 'border-red-200/90 bg-red-50/20',
    badge: 'bg-red-100 text-red-700',
    isAlert: true,
  },
  unpacked: {
    label: 'Chưa gói',
    accentBar: 'bg-amber-500',
    cardBorder: 'border-amber-200/80 bg-white',
    badge: 'bg-amber-100 text-amber-800',
  },
  packed: {
    label: 'Đã gói • Sẵn sàng',
    accentBar: 'bg-emerald-500',
    cardBorder: 'border-emerald-200/80 bg-white',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  delivered: {
    label: 'Đã giao',
    accentBar: 'bg-slate-300',
    cardBorder: 'border-slate-200 bg-slate-50/70',
    badge: 'bg-slate-200/80 text-slate-700',
  },
};

export function OrderCard({
  order,
  todayStr,
  onTogglePacked,
  onSetDelivered,
  onCopyShipper,
  onEdit,
  onDelete,
}: OrderCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const visualStatus = getOrderVisualStatus(order, todayStr);
  const meta = STATUS_META[visualStatus];
  const dateLabel = formatVietnameseDate(order.deliveryDate, todayStr);
  const cleanPhone = order.phone.replace(/\s+/g, '');
  const mapsUrl = order.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.address)}`
    : '';

  return (
    <article
      className={`relative rounded-2xl border shadow-xs transition hover:shadow-md ${meta.cardBorder} ${
        order.isDelivered ? 'opacity-85' : ''
      }`}
    >
      {/* Left Color Accent Bar */}
      <span
        aria-hidden="true"
        className={`absolute top-3 bottom-3 left-0 w-1 rounded-r-full ${meta.accentBar}`}
      />

      <div className="p-4 pl-4.5">
        {/* Top Row: Status Badge + Date/Slot + More Menu */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
            >
              {meta.isAlert && <AlertCircle className="h-3 w-3" />}
              {meta.label}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Clock className="h-3 w-3 text-slate-400" />
              {dateLabel}
              {order.deliveryTimeSlot ? ` • ${order.deliveryTimeSlot}` : ''}
            </span>
          </div>

          {/* Overflow Menu */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Tùy chọn đơn hàng"
              aria-expanded={menuOpen}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg animate-fade-in">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(order);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                  Sửa đơn hàng
                </button>
                {order.isDelivered && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSetDelivered(order, false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-amber-700 transition hover:bg-amber-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Hoàn tác đã giao
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(order);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa đơn
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Customer Info & COD Row */}
        <div className="mt-2.5 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-bold text-slate-900">
              {order.customerName}
            </h3>
            {order.phone && (
              <p className="mt-0.5 text-xs font-medium text-slate-600 tabular-nums">
                {order.phone}
              </p>
            )}
          </div>

          <div className="shrink-0 text-right">
            {order.isPaid ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 ring-1 ring-teal-200/80">
                <CreditCard className="h-3.5 w-3.5" />
                Đã CK
              </span>
            ) : (
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Thu hộ COD
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatVND(order.codAmount)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Address */}
        {order.address && (
          <div className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{order.address}</span>
          </div>
        )}

        {/* Product Note */}
        {order.note && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-100/80 px-3 py-2 text-xs leading-relaxed text-slate-700">
            <Package className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="whitespace-pre-line">{order.note}</span>
          </div>
        )}

        {/* Quick Status Controls: Pack Toggle & Mark Delivered */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {!order.isDelivered ? (
            <>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={order.isPacked}
                  aria-label={order.isPacked ? 'Đã gói hàng' : 'Chưa gói hàng'}
                  onClick={() => onTogglePacked(order)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                    order.isPacked ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
                      order.isPacked ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span
                  className={`text-xs font-semibold ${
                    order.isPacked ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {order.isPacked ? 'Đã gói' : 'Chưa gói'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSetDelivered(order, true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.97]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã giao
              </button>
            </>
          ) : (
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Đã hoàn tất giao hàng
              </span>
              <button
                type="button"
                onClick={() => onSetDelivered(order, false)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Hoàn tác
              </button>
            </div>
          )}
        </div>

        {/* 3 Quick Action Buttons: Copy Shipper / Call / Map */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onCopyShipper(order)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700 active:scale-[0.97]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="truncate">Copy Ship</span>
          </button>

          {cleanPhone ? (
            <a
              href={`tel:${cleanPhone}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-emerald-700 active:scale-[0.97]"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>Gọi điện</span>
            </a>
          ) : (
            <span className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-400">
              <Phone className="h-3.5 w-3.5" />
              <span>Gọi điện</span>
            </span>
          )}

          {mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-200 hover:bg-sky-50/70 hover:text-sky-700 active:scale-[0.97]"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Bản đồ</span>
            </a>
          ) : (
            <span className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-400">
              <MapPin className="h-3.5 w-3.5" />
              <span>Bản đồ</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
