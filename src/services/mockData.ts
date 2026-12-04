import type { Order } from '../types/order';
import { getOffsetDateStr, getTodayDateStr } from '../utils/date';

/**
 * Creates 8 diverse Vietnamese mock orders relative to today's local date:
 * - 1 overdue unpacked order
 * - 1 urgent today unpacked order
 * - 2 today packed orders (1 COD, 1 pre-paid)
 * - 2 tomorrow unpacked orders
 * - 1 next-week order
 * - 1 delivered order
 */
export function createInitialMockOrders(): Order[] {
  const today = getTodayDateStr();
  const yesterday = getOffsetDateStr(-1);
  const tomorrow = getOffsetDateStr(1);
  const nextWeek = getOffsetDateStr(5);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'ord-mock-1',
      customerName: 'Chị Nguyễn Thảo Vy',
      phone: '0912458790',
      address: '45 Nguyễn Đình Chiểu, P. Đa Kao, Q.1, TP.HCM',
      note: '2 hộp hạt macca Đắk Lắk 500g + 1 túi hạnh nhân rang bơ. Giao gọi trước 15 phút.',
      deliveryDate: yesterday,
      deliveryTimeSlot: 'Chiều (14h-17h30)',
      codAmount: 380000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-2',
      customerName: 'Anh Trần Minh Quân',
      phone: '0987654321',
      address: 'Tòa nhà Keangnam Landmark 72, Phạm Hùng, Nam Từ Liêm, Hà Nội',
      note: '1 áo sơ mi linen trắng size L + 1 quần tây xám size 32. Khách cần gấp đi tiệc tối nay!',
      deliveryDate: today,
      deliveryTimeSlot: 'Chiều (14h-17h30)',
      codAmount: 650000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-3',
      customerName: 'Lê Hoàng Bảo Ngọc',
      phone: '0903819274',
      address: '128 Phan Xích Long, P.2, Q. Phú Nhuận, TP.HCM',
      note: 'Set quà trà hoa cúc mật ong (kèm thiệp chúc mừng sinh nhật ghi tên "Chị Lan").',
      deliveryDate: today,
      deliveryTimeSlot: 'Sáng (8h-11h30)',
      codAmount: 420000,
      isPaid: false,
      isPacked: true,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-4',
      customerName: 'Phạm Quốc Hưng',
      phone: '0356128940',
      address: '214 Trần Duy Hưng, Trung Hòa, Cầu Giấy, Hà Nội',
      note: '1 bình giữ nhiệt Lock&Lock 750ml màu đen nhám + 1 túi vải canvas. Gửi lễ tân sảnh A.',
      deliveryDate: today,
      deliveryTimeSlot: 'Chiều (14h-17h30)',
      codAmount: 550000,
      isPaid: true,
      isPacked: true,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-5',
      customerName: 'Võ Thị Thu Hà',
      phone: '0778234912',
      address: '62 Võ Văn Tần, P. Võ Thị Sáu, Q.3, TP.HCM',
      note: '3 hũ sốt chấm muối ớt xanh + 2 gói khô gà lá chanh 250g. Đóng hộp xốp kỹ giúp khách.',
      deliveryDate: tomorrow,
      deliveryTimeSlot: 'Sáng (8h-11h30)',
      codAmount: 290000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-6',
      customerName: 'Đặng Gia Khánh',
      phone: '0869445210',
      address: '89 Láng Hạ, Đống Đa, Hà Nội',
      note: 'Combo 2 đôi tất thể thao + 1 giày chạy bộ size 41 (màu xanh navy). Cho khách kiểm tra hàng.',
      deliveryDate: tomorrow,
      deliveryTimeSlot: 'Tối (18h-21h)',
      codAmount: 840000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-7',
      customerName: 'Chị Bùi Mỹ Linh',
      phone: '0934778123',
      address: 'Vinhomes Central Park, Tòa Park 5, Bình Thạnh, TP.HCM',
      note: '5 hộp bánh trung thu handmade ít ngọt (mix thập cẩm & trà xanh). Đặt trước giao cuối tuần.',
      deliveryDate: nextWeek,
      deliveryTimeSlot: 'Giờ hành chính',
      codAmount: 1250000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ord-mock-8',
      customerName: 'Nguyễn Đức Anh',
      phone: '0965112389',
      address: '15 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội',
      note: '1 hộp cà phê rang xay Cầu Đất 1kg (xay pha phin). Đã giao thành công cho bảo vệ.',
      deliveryDate: yesterday,
      deliveryTimeSlot: 'Sáng (8h-11h30)',
      codAmount: 310000,
      isPaid: false,
      isPacked: true,
      isDelivered: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
