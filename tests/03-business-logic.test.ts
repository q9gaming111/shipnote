import { describe, expect, it } from 'vitest';
import { orderService } from '../src/services/orderService';
import {
  formatDateDDMMYYYY,
  getEffectiveOrderStatus,
  getMonthEndDateStr,
  getMonthStartDateStr,
  getOffsetDateStr,
  getOrderVisualStatus,
  getTodayDateStr,
  toLocalDateString,
} from '../src/utils/date';
import {
  buildShipperCopyText,
  extractVietnamesePhone,
  formatVND,
  normalizeSearchText,
} from '../src/utils/format';
import type { Order } from '../src/types/order';

describe('03. Business Logic, Utils & OrderService', () => {
  describe('extractVietnamesePhone', () => {
    it('trích xuất chính xác các định dạng SĐT Việt Nam 10 số', () => {
      expect(extractVietnamesePhone('0912345678')).toBe('0912345678');
      expect(extractVietnamesePhone('Chị Lan 0912.345.678 lấy 2 hộp')).toBe('0912345678');
      expect(extractVietnamesePhone('SĐT: 0987-654-321 giao chiều')).toBe('0987654321');
      expect(extractVietnamesePhone('Liên hệ +84 903 819 274 nhé')).toBe('0903819274');
      expect(extractVietnamesePhone('84356128940 giao giờ hành chính')).toBe('0356128940');
    });

    it('trả về null với chuỗi không có SĐT hợp lệ', () => {
      expect(extractVietnamesePhone('')).toBeNull();
      expect(extractVietnamesePhone('Đơn hàng 350.000đ giao Q1')).toBeNull();
      expect(extractVietnamesePhone('0912345')).toBeNull();
    });
  });

  describe('formatVND, normalizeSearchText & buildShipperCopyText', () => {
    it('format tiền VNĐ chuẩn dấu chấm ngăn cách hàng nghìn', () => {
      expect(formatVND(0)).toBe('0đ');
      expect(formatVND(1250000)).toBe('1.250.000đ');
      expect(formatVND(-5000)).toBe('0đ');
    });

    it('chuẩn hóa tìm kiếm tiếng Việt không dấu kể cả chữ đ', () => {
      expect(normalizeSearchText('Đặng Nguyễn Thảo Vy')).toBe('dang nguyen thao vy');
    });

    it('tạo chuỗi copy gửi shipper đúng mẫu cho cả COD và Đã CK', () => {
      const baseOrder: Order = {
        id: '1',
        customerName: 'Anh Quân',
        phone: '0987654321',
        address: '72 Phạm Hùng, Hà Nội',
        note: '1 áo sơ mi',
        deliveryDate: '2026-12-04',
        deliveryTimeSlot: 'Chiều',
        codAmount: 650000,
        isPaid: false,
        isPacked: true,
        isDelivered: false,
        createdAt: '',
        updatedAt: '',
      };

      expect(buildShipperCopyText(baseOrder)).toBe(
        'Khách: Anh Quân - SĐT: 0987654321 - Đ/C: 72 Phạm Hùng, Hà Nội - Thu hộ: 650.000đ - Note: 1 áo sơ mi'
      );

      expect(buildShipperCopyText({ ...baseOrder, isPaid: true })).toContain(
        'Thu hộ: 0đ (Đã CK)'
      );
    });
  });

  describe('Local Date & Status Utils', () => {
    it('format ngày cục bộ chính xác không lệch UTC', () => {
      expect(toLocalDateString(new Date(2026, 11, 4))).toBe('2026-12-04');
      expect(getMonthStartDateStr(new Date(2026, 11, 15))).toBe('2026-12-01');
      expect(getMonthEndDateStr(new Date(2026, 11, 15))).toBe('2026-12-31');
      expect(formatDateDDMMYYYY('2026-12-04')).toBe('04/12/2026');
    });

    it('phân loại đúng 5 trạng thái màu sắc OrderVisualStatus', () => {
      const today = '2026-12-04';
      const base: Order = {
        id: 'o1',
        customerName: 'A',
        phone: '',
        address: '',
        note: '',
        deliveryDate: today,
        deliveryTimeSlot: '',
        codAmount: 100000,
        isPaid: false,
        isPacked: false,
        isDelivered: false,
        createdAt: '',
        updatedAt: '',
      };

      expect(getOrderVisualStatus({ ...base, deliveryDate: '2026-12-03' }, today)).toBe('overdue');
      expect(getOrderVisualStatus({ ...base, deliveryDate: today, isPacked: false }, today)).toBe('urgent');
      expect(getOrderVisualStatus({ ...base, deliveryDate: '2026-12-05', isPacked: false }, today)).toBe('unpacked');
      expect(getOrderVisualStatus({ ...base, deliveryDate: today, isPacked: true }, today)).toBe('packed');
      expect(getOrderVisualStatus({ ...base, isDelivered: true }, today)).toBe('delivered');
      expect(getEffectiveOrderStatus({ ...base, status: 'cancelled' })).toBe('cancelled');
    });
  });

  describe('orderService (localStorage CRUD & Report query)', () => {
    it('tự seed 8 đơn mẫu khi localStorage trống và giữ rỗng khi đã xóa hết', async () => {
      const seeded = await orderService.listOrders();
      expect(seeded).toHaveLength(8);

      localStorage.setItem('shipnote_orders_v1', '[]');
      const empty = await orderService.listOrders();
      expect(empty).toHaveLength(0);
    });

    it('hỗ trợ đầy đủ create, update, togglePacked, setDelivered, delete', async () => {
      localStorage.setItem('shipnote_orders_v1', '[]');

      const created = await orderService.createOrder({
        customerName: 'Khách Test',
        phone: '0911223344',
        address: '123 Lê Lợi',
        note: '2 hộp trà',
        deliveryDate: getTodayDateStr(),
        deliveryTimeSlot: 'Sáng',
        codAmount: 250000,
        isPaid: false,
        isPacked: false,
        isDelivered: false,
      });

      expect(created.id).toBeTruthy();
      expect((await orderService.listOrders())).toHaveLength(1);

      const packed = await orderService.togglePacked(created.id);
      expect(packed.isPacked).toBe(true);

      const delivered = await orderService.setDelivered(created.id, true);
      expect(delivered.isDelivered).toBe(true);
      expect(delivered.isPacked).toBe(true);

      const updated = await orderService.updateOrder(created.id, { codAmount: 300000 });
      expect(updated.codAmount).toBe(300000);

      await orderService.deleteOrder(created.id);
      expect(await orderService.listOrders()).toHaveLength(0);
    });

    it('listOrdersForReport lọc chính xác theo khoảng ngày và trạng thái', async () => {
      const today = getTodayDateStr();
      const yesterday = getOffsetDateStr(-1);
      const nextWeek = getOffsetDateStr(7);

      const customOrders: Order[] = [
        {
          id: 'r1',
          customerName: 'A',
          phone: '0901',
          address: '',
          note: '',
          deliveryDate: yesterday,
          deliveryTimeSlot: '',
          codAmount: 100000,
          isPaid: false,
          isPacked: true,
          isDelivered: true,
          status: 'delivered',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
        {
          id: 'r2',
          customerName: 'B',
          phone: '0902',
          address: '',
          note: '',
          deliveryDate: today,
          deliveryTimeSlot: '',
          codAmount: 200000,
          isPaid: false,
          isPacked: false,
          isDelivered: false,
          status: 'cancelled',
          createdAt: '2026-12-02T00:00:00Z',
          updatedAt: '2026-12-02T00:00:00Z',
        },
        {
          id: 'r3',
          customerName: 'C',
          phone: '0903',
          address: '',
          note: '',
          deliveryDate: nextWeek,
          deliveryTimeSlot: '',
          codAmount: 300000,
          isPaid: false,
          isPacked: false,
          isDelivered: false,
          status: 'pending',
          createdAt: '2026-12-03T00:00:00Z',
          updatedAt: '2026-12-03T00:00:00Z',
        },
      ];
      localStorage.setItem('shipnote_orders_v1', JSON.stringify(customOrders));

      const onlyToday = await orderService.listOrdersForReport({
        startDate: today,
        endDate: today,
      });
      expect(onlyToday.map((o) => o.id)).toEqual(['r2']);

      const onlyCancelled = await orderService.listOrdersForReport({
        status: 'cancelled',
      });
      expect(onlyCancelled.map((o) => o.id)).toEqual(['r2']);

      const deliveredInRange = await orderService.listOrdersForReport({
        startDate: yesterday,
        endDate: today,
        status: 'delivered',
      });
      expect(deliveredInRange.map((o) => o.id)).toEqual(['r1']);
    });
  });
});
