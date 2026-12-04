import type { Order, OrderStatus, OrderVisualStatus } from '../types/order';

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Formats a Date object as local YYYY-MM-DD (never UTC toISOString,
 * which can shift dates by 1 day in UTC+7 around midnight).
 */
export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayDateStr(): string {
  return toLocalDateString(new Date());
}

export function getOffsetDateStr(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return toLocalDateString(date);
}

export function getMonthStartDateStr(baseDate = new Date()): string {
  return toLocalDateString(
    new Date(baseDate.getFullYear(), baseDate.getMonth(), 1)
  );
}

export function getMonthEndDateStr(baseDate = new Date()): string {
  return toLocalDateString(
    new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0)
  );
}

export function formatDateDDMMYYYY(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function getEffectiveOrderStatus(order: Order): OrderStatus {
  if (order.status) return order.status;
  return order.isDelivered ? 'delivered' : 'pending';
}

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/**
 * Parses a local YYYY-MM-DD string safely into a local Date at 00:00.
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Returns a concise, friendly Vietnamese date label:
 * "Hôm nay", "Ngày mai", "Hôm qua", or "T5, 10/12".
 */
export function formatVietnameseDate(dateStr: string, todayStr = getTodayDateStr()): string {
  if (!dateStr) return 'Chưa chọn ngày';
  if (dateStr === todayStr) return 'Hôm nay';
  if (dateStr === getOffsetDateStr(1)) return 'Ngày mai';
  if (dateStr === getOffsetDateStr(-1)) return 'Hôm qua';

  const date = parseLocalDate(dateStr);
  const weekday = WEEKDAY_LABELS[date.getDay()];
  return `${weekday}, ${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

/**
 * Returns the visual status category for color hierarchy:
 * - Red: overdue OR urgent (due today & unpacked)
 * - Amber/Orange: unpacked (upcoming)
 * - Green: packed & ready to ship
 * - Muted: delivered
 */
export function getOrderVisualStatus(
  order: Order,
  todayStr = getTodayDateStr()
): OrderVisualStatus {
  if (order.isDelivered) return 'delivered';
  if (order.deliveryDate < todayStr) return 'overdue';
  if (order.deliveryDate === todayStr && !order.isPacked) return 'urgent';
  if (!order.isPacked) return 'unpacked';
  return 'packed';
}
