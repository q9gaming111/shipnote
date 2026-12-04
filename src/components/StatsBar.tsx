import { PackageOpen, Truck, Banknote } from 'lucide-react';
import { formatVND } from '../utils/format';

interface StatsBarProps {
  needPackCount: number;
  urgentOrOverdueCount: number;
  todayDeliverCount: number;
  todayPackedCount: number;
  todayCodTotal: number;
}

export function StatsBar({
  needPackCount,
  urgentOrOverdueCount,
  todayDeliverCount,
  todayPackedCount,
  todayCodTotal,
}: StatsBarProps) {
  return (
    <section aria-label="Thống kê nhanh hôm nay" className="grid grid-cols-3 gap-2.5 sm:gap-4">
      {/* Card 1: Cần gói */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-slate-500 sm:text-xs">Cần gói</span>
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
              urgentOrOverdueCount > 0
                ? 'bg-red-50 text-red-600'
                : 'bg-amber-50 text-amber-600'
            }`}
          >
            <PackageOpen className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
          {needPackCount}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
          {urgentOrOverdueCount > 0 ? (
            <span className="text-red-600">{urgentOrOverdueCount} gấp / quá hạn</span>
          ) : (
            <span>Không có đơn gấp</span>
          )}
        </p>
      </div>

      {/* Card 2: Giao hôm nay */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-slate-500 sm:text-xs">
            Giao hôm nay
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Truck className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
          {todayDeliverCount}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-600">
          {todayPackedCount}/{todayDeliverCount} đã gói
        </p>
      </div>

      {/* Card 3: COD hôm nay */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-slate-500 sm:text-xs">COD hôm nay</span>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Banknote className="h-4 w-4" />
          </div>
        </div>
        <p
          className="mt-1.5 truncate text-base font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl"
          title={formatVND(todayCodTotal)}
        >
          {formatVND(todayCodTotal)}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
          Cần thu hộ
        </p>
      </div>
    </section>
  );
}
