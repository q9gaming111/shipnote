import { Search, X } from 'lucide-react';
import type { DashboardTab } from '../types/order';

interface TabCounts {
  today: number;
  upcoming: number;
  overdue: number;
  delivered: number;
  all: number;
}

interface SearchAndTabsProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  counts: TabCounts;
}

const TABS: { id: DashboardTab; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'upcoming', label: 'Sắp tới' },
  { id: 'overdue', label: 'Quá hạn' },
  { id: 'delivered', label: 'Đã giao' },
  { id: 'all', label: 'Tất cả' },
];

export function SearchAndTabs({
  searchQuery,
  onSearchChange,
  activeTab,
  onTabChange,
  counts,
}: SearchAndTabsProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Lọc đơn hàng"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = counts[tab.id];
          const isOverdueAlert = tab.id === 'overdue' && count > 0;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                isActive
                  ? isOverdueAlert
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-900 text-white'
                  : isOverdueAlert
                    ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-[20px] items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : isOverdueAlert
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Search */}
      <div className="relative w-full lg:w-80 xl:w-96">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm tên khách, SĐT, địa chỉ, ghi chú..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-9 pl-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Xóa tìm kiếm"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
