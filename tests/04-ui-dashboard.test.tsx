import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';

describe('04. UI/UX Dashboard, OrderCard & Anti-Lag Modals', () => {
  it('hiển thị đúng thống kê, chia 2 khu vực Hôm nay và bỏ nút Bản đồ / Gọi điện', async () => {
    render(<App />);

    // Đợi 8 đơn mẫu tải xong
    expect(await screen.findByText('Anh Trần Minh Quân')).toBeInTheDocument();
    expect(screen.getByText('Lê Hoàng Bảo Ngọc')).toBeInTheDocument();

    // 2 khu vực rõ ràng
    expect(screen.getByText('Cần gói ngay')).toBeInTheDocument();
    expect(screen.getByText('Cần giao hôm nay')).toBeInTheDocument();

    // Banner cảnh báo đơn quá hạn
    expect(screen.getByText(/Có 1 đơn quá hạn chưa giao/i)).toBeInTheDocument();

    // Kiểm tra Stats: COD hôm nay = 650.000 (Quân) + 420.000 (Ngọc) = 1.070.000đ (Hưng Đã CK không tính)
    expect(screen.getByText('1.070.000đ')).toBeInTheDocument();

    // OrderCard gọn: KHÔNG có nút Bản đồ và KHÔNG có nút Gọi điện
    expect(screen.queryByText('Bản đồ')).not.toBeInTheDocument();
    expect(screen.queryByText('Gọi điện')).not.toBeInTheDocument();
    expect(screen.getAllByText('Copy Ship').length).toBeGreaterThan(0);
  });

  it('gạt công tắc Đã gói, bấm Đã giao + Hoàn tác, và Copy Ship hiện Toast', async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    Object.defineProperty(window, 'isSecureContext', {
      value: true,
      configurable: true,
    });

    render(<App />);
    const quanCardHeading = await screen.findByText('Anh Trần Minh Quân');
    const quanCard = quanCardHeading.closest('article')!;

    // 1. Copy Shipper
    await user.click(within(quanCard).getByRole('button', { name: /Copy Ship/i }));
    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining('Khách: Anh Trần Minh Quân - SĐT: 0987654321')
    );
    expect(await screen.findByText('Đã copy thông tin gửi shipper!')).toBeInTheDocument();

    // 2. Toggle Chưa gói -> Đã gói
    const packSwitch = within(quanCard).getByRole('switch');
    expect(packSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(packSwitch);

    await waitFor(() => {
      const updatedHeading = screen.getByText('Anh Trần Minh Quân');
      const updatedCard = updatedHeading.closest('article')!;
      expect(within(updatedCard).getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    });

    // 3. Bấm Đã giao -> biến khỏi tab Hôm nay -> bấm Hoàn tác trên Toast
    const updatedCard = screen.getByText('Anh Trần Minh Quân').closest('article')!;
    await user.click(within(updatedCard).getByRole('button', { name: /Đã giao/i }));

    await waitFor(() => {
      expect(screen.queryByText('Anh Trần Minh Quân')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(await screen.findByText('Anh Trần Minh Quân')).toBeInTheDocument();
  });

  it('tìm kiếm không dấu và chuyển tab lọc hoạt động chính xác', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Anh Trần Minh Quân');

    // Chuyển tab Quá hạn -> thấy Chị Nguyễn Thảo Vy
    await user.click(screen.getByRole('tab', { name: /Quá hạn/i }));
    expect(await screen.findByText('Chị Nguyễn Thảo Vy')).toBeInTheDocument();

    // Tìm kiếm không dấu
    const searchInput = screen.getByPlaceholderText(/Tìm tên khách/i);
    await user.type(searchInput, 'thao vy');
    expect(screen.getByText('Chị Nguyễn Thảo Vy')).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'khong-ton-tai-xyz');
    expect(screen.getByText('Không tìm thấy đơn hàng phù hợp')).toBeInTheDocument();
  });

  it('mở popup Tạo đơn không dùng backdrop-blur (anti-lag), dán nhanh tin nhắn bắt SĐT & tạo đơn mới', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Anh Trần Minh Quân');

    // Mở popup Tạo đơn bằng nút trên Header
    const addButtons = screen.getAllByRole('button', { name: /Thêm đơn/i });
    await user.click(addButtons[0]);

    const dialog = screen.getByRole('dialog');
    // Chống hồi quy lỗi lag: overlay KHÔNG được có backdrop-blur
    expect(dialog.className).not.toContain('backdrop-blur');

    // Dán nhanh tin nhắn khách -> tự trích xuất SĐT 10 số & điền ghi chú
    const quickPaste = screen.getByLabelText(/Dán nhanh tin nhắn khách/i);
    await user.type(
      quickPaste,
      'Chị Mai 0918.222.333 lấy 3 hộp bánh giao 10 Hai Bà Trưng'
    );

    expect(screen.getByText(/Đã trích xuất SĐT: 0918222333/i)).toBeInTheDocument();
    const phoneInput = screen.getByPlaceholderText('0912345678') as HTMLInputElement;
    expect(phoneInput.value).toBe('0918222333');

    // Điền tên khách và chọn Hôm nay -> tạo đơn
    await user.type(screen.getByPlaceholderText(/VD: Chị Minh Anh/i), 'Chị Mai Test');
    await user.click(within(dialog).getByRole('button', { name: 'Hôm nay' }));
    await user.click(within(dialog).getByRole('button', { name: 'Tạo đơn hàng' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('Chị Mai Test')).toBeInTheDocument();
  });

  it('xóa đơn qua ConfirmDialog, mở TelegramModal (không backdrop-blur) và chuyển AuthView', async () => {
    const user = userEvent.setup();
    render(<App />);
    const ngocCard = (await screen.findByText('Lê Hoàng Bảo Ngọc')).closest('article')!;

    // Xóa đơn
    await user.click(within(ngocCard).getByRole('button', { name: 'Tùy chọn đơn hàng' }));
    await user.click(screen.getByRole('button', { name: 'Xóa đơn' }));

    const confirmDialog = screen.getByRole('dialog');
    expect(confirmDialog.className).not.toContain('backdrop-blur');
    await user.click(within(confirmDialog).getByRole('button', { name: 'Xóa đơn' }));

    await waitFor(() => {
      expect(screen.queryByText('Lê Hoàng Bảo Ngọc')).not.toBeInTheDocument();
    });

    // Mở Telegram Modal
    await user.click(screen.getByRole('button', { name: /Kết nối Telegram/i }));
    const tgDialog = screen.getByRole('dialog');
    expect(tgDialog.className).not.toContain('backdrop-blur');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Chuyển sang AuthView và quay lại bằng "Vào dùng thử ngay"
    await user.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    expect(screen.getByText(/Vào dùng thử ngay/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Vào dùng thử ngay/i }));
    expect(await screen.findByText('Anh Trần Minh Quân')).toBeInTheDocument();
  });
});
