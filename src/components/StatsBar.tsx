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
    <section
      aria-label="Thống kê nhanh hôm nay"
      className="grid grid-cols-3 gap-2 sm:gap-4"
    >
      {/* Card 1: Cần gói */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 sm:px-5 sm:py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Cần gói
          </span>
          {urgentOrOverdueCount > 0 && (
            <span className="hidden rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600 sm:inline-block">
              {urgentOrOverdueCount} gấp / quá hạn
            </span>
          )}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <p className="text-lg font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {needPackCount}
          </p>
          {urgentOrOverdueCount > 0 && (
            <span className="truncate text-[10px] font-semibold text-red-600 sm:hidden">
              {urgentOrOverdueCount} gấp
            </span>
          )}
        </div>
      </div>

      {/* Card 2: Giao hôm nay */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 sm:px-5 sm:py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Giao hôm nay
          </span>
          <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-block">
            {todayPackedCount}/{todayDeliverCount} đã gói
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <p className="text-lg font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {todayDeliverCount}
          </p>
          <span className="truncate text-[10px] font-medium text-emerald-600 sm:hidden">
            {todayPackedCount} gói
          </span>
        </div>
      </div>

      {/* Card 3: COD hôm nay */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 sm:px-5 sm:py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            COD hôm nay
          </span>
          <span className="hidden text-[11px] font-medium text-slate-400 sm:inline-block">
            Cần thu hộ
          </span>
        </div>
        <p
          className="mt-1 truncate text-sm font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl"
          title={formatVND(todayCodTotal)}
        >
          {formatVND(todayCodTotal)}
        </p>
      </div>
    </section>
  );
}
