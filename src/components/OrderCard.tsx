import { memo, useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Copy,
  CheckCircle2,
  MoreVertical,
  Pencil,
  Trash2,
  Clock,
  RotateCcw,
  AlertCircle,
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
    cardBorder: 'border-red-200 bg-white',
    badge: 'bg-red-50 text-red-700',
    isAlert: true,
  },
  urgent: {
    label: 'Đơn gấp',
    accentBar: 'bg-red-500',
    cardBorder: 'border-red-200 bg-white',
    badge: 'bg-red-50 text-red-700',
    isAlert: true,
  },
  unpacked: {
    label: 'Chưa gói',
    accentBar: 'bg-amber-400',
    cardBorder: 'border-slate-200 bg-white',
    badge: 'bg-amber-50 text-amber-800',
  },
  packed: {
    label: 'Đã gói',
    accentBar: 'bg-emerald-500',
    cardBorder: 'border-slate-200 bg-white',
    badge: 'bg-emerald-50 text-emerald-700',
  },
  delivered: {
    label: 'Đã giao',
    accentBar: 'bg-slate-300',
    cardBorder: 'border-slate-200 bg-slate-50/70',
    badge: 'bg-slate-200/80 text-slate-600',
  },
};

export const OrderCard = memo(function OrderCard({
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

  return (
    <article
      className={`relative min-w-0 rounded-xl border transition-colors hover:border-slate-300 ${meta.cardBorder} ${
        order.isDelivered ? 'opacity-80' : ''
      }`}
    >
      {/* Left Status Accent Strip */}
      <span
        aria-hidden="true"
        className={`absolute top-3 bottom-3 left-0 w-1 rounded-r-full ${meta.accentBar}`}
      />

      <div className="p-3.5 pl-4">
        {/* Top Row: Status + Date/Slot + Overflow Menu */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
            >
              {meta.isAlert && <AlertCircle className="h-3 w-3" />}
              {meta.label}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <Clock className="h-3 w-3 text-slate-400" />
              {dateLabel}
              {order.deliveryTimeSlot ? ` · ${order.deliveryTimeSlot}` : ''}
            </span>
          </div>

          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Tùy chọn đơn hàng"
              aria-expanded={menuOpen}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 z-20 mt-1 w-38 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(order);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                  Sửa đơn
                </button>
                {order.isDelivered && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSetDelivered(order, false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-amber-700 transition-colors hover:bg-amber-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Hoàn tác giao
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(order);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa đơn
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Customer Name, Phone & COD */}
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-bold text-slate-900">
              {order.customerName}
            </h3>
            {order.phone && (
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {order.phone}
              </p>
            )}
          </div>

          <div className="shrink-0 text-right">
            {order.isPaid ? (
              <span className="inline-block rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">
                Đã CK
              </span>
            ) : (
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {formatVND(order.codAmount)}
              </span>
            )}
          </div>
        </div>

        {/* Address */}
        {order.address && (
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="min-w-0 break-words">{order.address}</span>
          </p>
        )}

        {/* Product Note */}
        {order.note && (
          <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs leading-relaxed text-slate-700">
            <span className="whitespace-pre-line break-words">{order.note}</span>
          </div>
        )}

        {/* Single Clean Footer Action Bar */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          {!order.isDelivered ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={order.isPacked}
                aria-label={order.isPacked ? 'Đã gói hàng' : 'Chưa gói hàng'}
                onClick={() => onTogglePacked(order)}
                className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  order.isPacked ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                    order.isPacked ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <span
                className={`text-xs font-medium ${
                  order.isPacked ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {order.isPacked ? 'Đã gói' : 'Chưa gói'}
              </span>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Hoàn tất
            </span>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopyShipper(order)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Ship
            </button>

            {!order.isDelivered ? (
              <button
                type="button"
                onClick={() => onSetDelivered(order, true)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã giao
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSetDelivered(order, false)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Hoàn tác
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});
