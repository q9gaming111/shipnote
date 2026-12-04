import { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Search,
  X,
  Calendar,
  Filter,
  Loader2,
  Inbox,
  CheckCircle2,
  Clock,
  Receipt,
} from 'lucide-react';
import type { Order, OrderStatus } from '../types/order';
import { orderService } from '../services/orderService';
import {
  formatDateDDMMYYYY,
  getEffectiveOrderStatus,
  getMonthEndDateStr,
  getMonthStartDateStr,
  getOffsetDateStr,
  getTodayDateStr,
} from '../utils/date';
import { formatVND, normalizeSearchText } from '../utils/format';

type DatePreset = 'today' | '7days' | 'this_month' | 'all' | 'custom';

interface ReportScreenProps {
  refreshTrigger: number;
  onNotify: (
    message: string,
    options?: { type?: 'success' | 'info' | 'error' }
  ) => void;
}

const STATUS_DISPLAY: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Chờ giao',
    badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70',
  },
  delivering: {
    label: 'Đang giao',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70',
  },
  delivered: {
    label: 'Đã giao',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'bg-red-50 text-red-600 ring-1 ring-red-200/70',
  },
};

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatExcelPhone(phone: string): string {
  const clean = (phone || '').trim();
  if (!clean) return '';
  // Định dạng ="0912..." giúp Excel giữ nguyên số 0 ở đầu khi mở file CSV
  return `="${clean.replace(/"/g, '""')}"`;
}

export function ReportScreen({ refreshTrigger, onNotify }: ReportScreenProps) {
  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [startDate, setStartDate] = useState<string>(() => getMonthStartDateStr());
  const [endDate, setEndDate] = useState<string>(() => getMonthEndDateStr());
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const applyPreset = (nextPreset: Exclude<DatePreset, 'custom'>) => {
    setPreset(nextPreset);
    if (nextPreset === 'today') {
      const today = getTodayDateStr();
      setStartDate(today);
      setEndDate(today);
    } else if (nextPreset === '7days') {
      setStartDate(getOffsetDateStr(-6));
      setEndDate(getTodayDateStr());
    } else if (nextPreset === 'this_month') {
      setStartDate(getMonthStartDateStr());
      setEndDate(getMonthEndDateStr());
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  // Query dữ liệu báo cáo từ Supabase (hoặc localStorage fallback) theo startDate, endDate, status
  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');

    orderService
      .listOrdersForReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        status: statusFilter,
      })
      .then((rows) => {
        if (!active) return;
        setOrders(rows);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Không thể tải dữ liệu báo cáo.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [startDate, endDate, statusFilter, refreshTrigger]);

  // Lọc nhanh client-side theo Tên khách hàng hoặc SĐT
  const filteredOrders = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) return orders;
    return orders.filter((order) => {
      const target = normalizeSearchText(`${order.customerName} ${order.phone}`);
      return target.includes(q);
    });
  }, [orders, searchQuery]);

  // Tính toán thống kê doanh thu theo đúng quy ước:
  // - cancelled: không tính vào doanh thu
  // - Tiền đã thu: delivered HOẶC isPaid === true (không bị hủy)
  // - Tiền chờ thu: pending / delivering và isPaid === false
  const summary = useMemo(() => {
    let validCount = 0;
    let cancelledCount = 0;
    let collectedTotal = 0;
    let pendingTotal = 0;

    for (const order of filteredOrders) {
      const status = getEffectiveOrderStatus(order);
      if (status === 'cancelled') {
        cancelledCount += 1;
        continue;
      }

      validCount += 1;
      const amount = Number(order.codAmount) || 0;
      if (status === 'delivered' || order.isPaid) {
        collectedTotal += amount;
      } else {
        pendingTotal += amount;
      }
    }

    return {
      validCount,
      cancelledCount,
      collectedTotal,
      pendingTotal,
      grandTotal: collectedTotal + pendingTotal,
    };
  }, [filteredOrders]);

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      onNotify('Không có đơn hàng nào để xuất file.', { type: 'info' });
      return;
    }

    const headers = [
      'STT',
      'Ngày giao',
      'Tên khách hàng',
      'SĐT',
      'Trạng thái',
      'Hình thức',
      'Tiền thu được (VNĐ)',
      'Tình trạng tiền',
      'Ghi chú',
    ];

    const rows = filteredOrders.map((order, idx) => {
      const status = getEffectiveOrderStatus(order);
      const isCancelled = status === 'cancelled';
      const isCollected = !isCancelled && (status === 'delivered' || order.isPaid);
      const amount = isCancelled ? 0 : Number(order.codAmount) || 0;

      const moneyState = isCancelled
        ? 'Đã hủy (không tính)'
        : isCollected
          ? 'Đã thu'
          : 'Chờ thu';

      return [
        idx + 1,
        formatDateDDMMYYYY(order.deliveryDate),
        order.customerName,
        formatExcelPhone(order.phone),
        STATUS_DISPLAY[status].label,
        order.isPaid ? 'Đã CK' : 'COD',
        amount,
        moneyState,
        order.note || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const totalRow = [
      '',
      'TỔNG CỘNG',
      `${summary.validCount} đơn hợp lệ`,
      '',
      '',
      `Đã thu: ${formatVND(summary.collectedTotal)} | Chờ thu: ${formatVND(summary.pendingTotal)}`,
      summary.grandTotal,
      '',
      '',
    ]
      .map(escapeCsvCell)
      .join(',');

    // Thêm \uFEFF (UTF-8 BOM) ở đầu file để mở trên Excel không bị lỗi font tiếng Việt
    const csvContent =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows, totalRow].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const rangeTag =
      startDate || endDate
        ? `${startDate || 'start'}_den_${endDate || 'now'}`
        : 'tat-ca';

    const link = document.createElement('a');
    link.href = url;
    link.download = `ShipNote-BaoCao-${rangeTag}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onNotify(`Đã xuất ${filteredOrders.length} đơn ra file Excel (CSV)!`, {
      type: 'success',
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Export Button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            Báo cáo đơn hàng &amp; Doanh thu
          </h1>
          <p className="text-xs text-slate-500">
            {startDate || endDate
              ? `Kỳ báo cáo: ${startDate ? formatDateDDMMYYYY(startDate) : '...'} → ${
                  endDate ? formatDateDDMMYYYY(endDate) : '...'
                }`
              : 'Đang hiển thị toàn bộ đơn hàng'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={isLoading || filteredOrders.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 sm:text-sm"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Xuất Excel (CSV)
        </button>
      </div>

      {/* 3 Top Summary Stat Cards */}
      <section
        aria-label="Tổng hợp báo cáo"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Tổng số đơn hợp lệ
            </span>
            <Receipt className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {summary.validCount}
            </p>
            {summary.cancelledCount > 0 && (
              <span className="text-xs font-medium text-slate-400">
                ({summary.cancelledCount} đơn hủy)
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-white px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Tổng tiền đã thu
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
            {formatVND(summary.collectedTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Đơn đã giao hoặc khách đã chuyển khoản
          </p>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-white px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Tổng tiền chờ thu
            </span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
            {formatVND(summary.pendingTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Đơn chờ giao / đang giao (COD)
          </p>
        </div>
      </section>

      {/* Filter Panel */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        {/* Quick Date Range Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'today', label: 'Hôm nay' },
              { id: '7days', label: '7 ngày' },
              { id: 'this_month', label: 'Tháng này' },
              { id: 'all', label: 'Tất cả' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                preset === item.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Custom Filters: From Date, To Date, Status Dropdown, Search */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Calendar className="h-3 w-3" />
              Từ ngày
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPreset('custom');
              }}
              className="block w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition-colors focus:border-indigo-500 sm:text-sm"
            />
          </div>

          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Calendar className="h-3 w-3" />
              Đến ngày
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPreset('custom');
              }}
              className="block w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition-colors focus:border-indigo-500 sm:text-sm"
            />
          </div>

          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Filter className="h-3 w-3" />
              Trạng thái
            </label>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | OrderStatus)
              }
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition-colors focus:border-indigo-500 sm:text-sm"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Chờ giao</option>
              <option value="delivering">Đang giao</option>
              <option value="delivered">Đã giao</option>
              <option value="cancelled">Đã hủy</option>
            </select>
          </div>

          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Search className="h-3 w-3" />
              Tìm theo Tên / SĐT
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nhập tên khách hoặc SĐT..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-3 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500 sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Data Table (Desktop) & Stacked Cards (Mobile) */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Đang tải dữ liệu báo cáo...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
              <Inbox className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-800">
              Không có đơn hàng trong khoảng lọc này
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Hãy thử chọn khoảng thời gian rộng hơn hoặc đổi bộ lọc trạng thái.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="w-12 px-4 py-3 text-center">STT</th>
                    <th className="px-4 py-3">Ngày giao</th>
                    <th className="px-4 py-3">Tên khách hàng</th>
                    <th className="px-4 py-3">SĐT</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Hình thức</th>
                    <th className="px-4 py-3 text-right">Tiền thu được</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((order, idx) => {
                    const status = getEffectiveOrderStatus(order);
                    const isCancelled = status === 'cancelled';
                    const isCollected =
                      !isCancelled && (status === 'delivered' || order.isPaid);
                    const statusMeta = STATUS_DISPLAY[status];

                    return (
                      <tr
                        key={order.id}
                        className={`transition-colors hover:bg-slate-50/80 ${
                          isCancelled ? 'bg-slate-50/40 text-slate-400' : ''
                        }`}
                      >
                        <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600 tabular-nums">
                          {formatDateDDMMYYYY(order.deliveryDate)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold ${
                              isCancelled
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {order.customerName}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">
                          {order.phone || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              order.isPaid
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {order.isPaid ? 'Đã CK' : 'COD'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums">
                          {isCancelled ? (
                            <span className="line-through text-slate-400">
                              {formatVND(order.codAmount)}
                            </span>
                          ) : (
                            <span
                              className={
                                isCollected
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }
                            >
                              {formatVND(order.codAmount)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                    <td colSpan={6} className="px-4 py-3.5 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Tổng cộng ({summary.validCount} đơn hợp lệ)
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          Đã thu:{' '}
                          <strong className="text-emerald-700">
                            {formatVND(summary.collectedTotal)}
                          </strong>{' '}
                          · Chờ thu:{' '}
                          <strong className="text-amber-700">
                            {formatVND(summary.pendingTotal)}
                          </strong>
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right text-base font-bold text-slate-900 tabular-nums">
                      {formatVND(summary.grandTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Responsive List View */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredOrders.map((order, idx) => {
                const status = getEffectiveOrderStatus(order);
                const isCancelled = status === 'cancelled';
                const isCollected =
                  !isCancelled && (status === 'delivered' || order.isPaid);
                const statusMeta = STATUS_DISPLAY[status];

                return (
                  <div
                    key={order.id}
                    className={`p-3.5 ${isCancelled ? 'bg-slate-50/60' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <span className="font-semibold">#{idx + 1}</span>
                          <span>·</span>
                          <span className="tabular-nums">
                            {formatDateDDMMYYYY(order.deliveryDate)}
                          </span>
                        </div>
                        <p
                          className={`mt-0.5 truncate text-sm font-bold ${
                            isCancelled
                              ? 'line-through text-slate-400'
                              : 'text-slate-900'
                          }`}
                        >
                          {order.customerName}
                        </p>
                        {order.phone && (
                          <p className="text-xs text-slate-500 tabular-nums">
                            {order.phone}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={`text-sm font-bold tabular-nums ${
                            isCancelled
                              ? 'line-through text-slate-400'
                              : isCollected
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {formatVND(order.codAmount)}
                        </p>
                        <div className="mt-1 flex items-center justify-end gap-1">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              order.isPaid
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {order.isPaid ? 'Đã CK' : 'COD'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Mobile Total Footer */}
              <div className="border-t-2 border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Tổng cộng ({summary.validCount} đơn hợp lệ)
                  </span>
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    {formatVND(summary.grandTotal)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Đã thu:{' '}
                    <strong className="text-emerald-700">
                      {formatVND(summary.collectedTotal)}
                    </strong>
                  </span>
                  <span>
                    Chờ thu:{' '}
                    <strong className="text-amber-700">
                      {formatVND(summary.pendingTotal)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
