import type { Order } from '../types/order';

const vndFormatter = new Intl.NumberFormat('vi-VN');

export function formatVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${vndFormatter.format(safe)}đ`;
}

/**
 * Extracts a 10-digit Vietnamese mobile phone number from arbitrary text.
 * Supports 0xxxxxxxxx, +84xxxxxxxxx, 84xxxxxxxxx with optional spaces, dots, or hyphens.
 */
export function extractVietnamesePhone(text: string): string | null {
  if (!text) return null;
  const regex = /(?:\+?84[\s.\-]?|0)(?:[35789])(?:[\s.\-]?\d){8}\b/g;
  const match = text.match(regex);
  if (!match || match.length === 0) return null;

  const digitsOnly = match[0].replace(/\D/g, '');
  if (digitsOnly.startsWith('84') && digitsOnly.length === 11) {
    return `0${digitsOnly.slice(2)}`;
  }
  if (digitsOnly.startsWith('0') && digitsOnly.length === 10) {
    return digitsOnly;
  }
  return null;
}

/**
 * Normalizes Vietnamese text for accent-insensitive, case-insensitive search.
 */
export function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Formats order info for 1-tap copy & send to shipper.
 */
export function buildShipperCopyText(order: Order): string {
  const codText = order.isPaid
    ? '0đ (Đã CK)'
    : order.codAmount > 0
      ? formatVND(order.codAmount)
      : '0đ';
  return `Khách: ${order.customerName} - SĐT: ${order.phone || 'Chưa có'} - Đ/C: ${order.address || 'Chưa có'} - Thu hộ: ${codText} - Note: ${order.note || 'Không có'}`;
}

/**
 * Copies text to clipboard with fallback for non-HTTPS or older browsers.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
