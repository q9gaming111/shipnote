import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import type { Order } from '../src/types/order';
import { getTodayDateStr } from '../src/utils/date';

function seedReportOrders(): Order[] {
  const today = getTodayDateStr();
  const now = new Date().toISOString();
  const orders: Order[] = [
    {
      id: 'rep-1',
      customerName: 'Nguyễn Đã Giao',
      phone: '0911111111',
      address: 'Q1',
      note: 'Đơn đã giao',
      deliveryDate: today,
      deliveryTimeSlot: 'Sáng',
      codAmount: 400000,
      isPaid: false,
      isPacked: true,
      isDelivered: true,
      status: 'delivered',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rep-2',
      customerName: 'Trần Chuyển Khoản',
      phone: '0922222222',
      address: 'Q2',
      note: 'Đã CK trước',
      deliveryDate: today,
      deliveryTimeSlot: 'Chiều',
      codAmount: 300000,
      isPaid: true,
      isPacked: false,
      isDelivered: false,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rep-3',
      customerName: 'Lê Chờ Thu COD',
      phone: '0933333333',
      address: 'Q3',
      note: 'Chờ giao COD',
      deliveryDate: today,
      deliveryTimeSlot: 'Tối',
      codAmount: 250000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rep-4',
      customerName: 'Phạm Đang Giao',
      phone: '0944444444',
      address: 'Q4',
      note: 'Shipper đang giao',
      deliveryDate: today,
      deliveryTimeSlot: 'Chiều',
      codAmount: 150000,
      isPaid: false,
      isPacked: true,
      isDelivered: false,
      status: 'delivering',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rep-5',
      customerName: 'Hoàng Đơn Hủy',
      phone: '0955555555',
      address: 'Q5',
      note: 'Khách bom hàng',
      deliveryDate: today,
      deliveryTimeSlot: 'Sáng',
      codAmount: 999000,
      isPaid: false,
      isPacked: false,
      isDelivered: false,
      status: 'cancelled',
      createdAt: now,
      updatedAt: now,
    },
  ];
  localStorage.setItem('shipnote_orders_v1', JSON.stringify(orders));
  return orders;
}

describe('05. UI/UX Report Screen, Revenue Rules & CSV Export', () => {
  it('tính đúng đơn hợp lệ, tiền đã thu, tiền chờ thu, gạch ngang đơn hủy và hiển thị tfoot Tổng cộng', async () => {
    seedReportOrders();
    const user = userEvent.setup();
    render(<App />);

    // Bấm tab "Báo cáo" trên Header
    const reportButtons = await screen.findAllByRole('button', { name: /Báo cáo/i });
    await user.click(reportButtons[0]);

    expect(await screen.findByText(/Báo cáo đơn hàng/i)).toBeInTheDocument();

    // Đợi dữ liệu bảng tải xong
    const table = await screen.findByRole('table');
    expect(within(table).getByText('Nguyễn Đã Giao')).toBeInTheDocument();

    // 3 thẻ thống kê đầu trang:
    // - Đơn hợp lệ: 4 (1 đơn hủy)
    // - Tiền đã thu: 400.000 (delivered) + 300.000 (isPaid=true) = 700.000đ
    // - Tiền chờ thu: 250.000 (pending COD) + 150.000 (delivering COD) = 400.000đ
    const statsSection = screen.getByLabelText('Tổng hợp báo cáo');
    expect(within(statsSection).getByText('4')).toBeInTheDocument();
    expect(within(statsSection).getByText('(1 đơn hủy)')).toBeInTheDocument();
    expect(within(statsSection).getByText('700.000đ')).toBeInTheDocument();
    expect(within(statsSection).getByText('400.000đ')).toBeInTheDocument();

    // Đơn hủy có gạch ngang (line-through) và không tính vào Tổng cộng
    const cancelledName = within(table).getByText('Hoàng Đơn Hủy');
    expect(cancelledName.className).toContain('line-through');
    const cancelledAmount = within(table).getByText('999.000đ');
    expect(cancelledAmount.className).toContain('line-through');

    // tfoot Tổng cộng = 700.000 + 400.000 = 1.100.000đ
    const tfoot = table.querySelector('tfoot')!;
    expect(within(tfoot).getByText('1.100.000đ')).toBeInTheDocument();
    expect(within(tfoot).getByText(/Tổng cộng \(4 đơn hợp lệ\)/i)).toBeInTheDocument();
  });

  it('lọc theo dropdown Trạng thái và tìm kiếm theo Tên / SĐT hoạt động chính xác', async () => {
    seedReportOrders();
    const user = userEvent.setup();
    render(<App />);

    const reportButtons = await screen.findAllByRole('button', { name: /Báo cáo/i });
    await user.click(reportButtons[0]);
    await screen.findByRole('table');

    // Lọc Trạng thái = Đã hủy
    const statusSelect = screen.getByRole('combobox');
    await user.selectOptions(statusSelect, 'cancelled');

    await waitFor(() => {
      const table = screen.getByRole('table');
      expect(within(table).getByText('Hoàng Đơn Hủy')).toBeInTheDocument();
      expect(within(table).queryByText('Nguyễn Đã Giao')).not.toBeInTheDocument();
    });

    // Tổng tiền khi chỉ lọc đơn hủy = 0đ
    const tfootCancelled = screen.getByRole('table').querySelector('tfoot')!;
    expect(tfootCancelled.querySelector('td:last-child')).toHaveTextContent('0đ');

    // Trả về Tất cả trạng thái & tìm theo SĐT
    await user.selectOptions(statusSelect, 'all');
    await user.type(
      screen.getByPlaceholderText(/Nhập tên khách hoặc SĐT/i),
      '0922222222'
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Trần Chuyển Khoản')).toBeInTheDocument();
    expect(within(table).queryByText('Nguyễn Đã Giao')).not.toBeInTheDocument();
  });

  it('Xuất Excel (CSV) có UTF-8 BOM (\\uFEFF), giữ số 0 đầu SĐT và dòng TỔNG CỘNG', async () => {
    seedReportOrders();
    const user = userEvent.setup();

    let capturedCsv = '';
    let capturedBytes: Uint8Array | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      if (blob instanceof Blob) {
        void blob.arrayBuffer().then((buf) => {
          capturedBytes = new Uint8Array(buf);
          capturedCsv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(buf);
        });
      }
      return 'blob:mock-csv-url';
    });
    URL.revokeObjectURL = vi.fn();

    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      render(<App />);
      const reportButtons = await screen.findAllByRole('button', { name: /Báo cáo/i });
      await user.click(reportButtons[0]);
      await screen.findByRole('table');

      await user.click(screen.getByRole('button', { name: /Xuất Excel \(CSV\)/i }));

      await waitFor(() => {
        expect(capturedBytes).not.toBeNull();
      });

      // 1. Kiểm tra 3 byte đầu tiên đúng chuẩn UTF-8 BOM (EF BB BF) cho Excel
      expect(Array.from(capturedBytes!.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      expect(capturedCsv.charCodeAt(0)).toBe(0xfeff);
      // 2. Có header tiếng Việt
      expect(capturedCsv).toContain('STT,Ngày giao,Tên khách hàng,SĐT,Trạng thái');
      // 3. Giữ nguyên số 0 đầu SĐT
      expect(capturedCsv).toContain('=""0911111111""');
      // 4. Đơn hủy có tiền = 0 và ghi rõ "Đã hủy (không tính)"
      expect(capturedCsv).toContain('Hoàng Đơn Hủy');
      expect(capturedCsv).toContain('Đã hủy (không tính)');
      // 5. Có dòng TỔNG CỘNG cuối file = 1100000
      expect(capturedCsv).toContain('TỔNG CỘNG');
      expect(capturedCsv).toContain('1100000');

      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(await screen.findByText(/Đã xuất 5 đơn ra file Excel/i)).toBeInTheDocument();
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
