import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  X,
  ClipboardPaste,
  CheckCircle2,
  Calendar,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { Order, OrderInput } from '../types/order';
import { getOffsetDateStr, getTodayDateStr } from '../utils/date';
import { extractVietnamesePhone, formatVND } from '../utils/format';

interface OrderFormModalProps {
  editingOrder: Order | null;
  onClose: () => void;
  onSubmit: (data: OrderInput) => void;
}

const TIME_SLOT_PRESETS = [
  'Sáng (8h-11h30)',
  'Chiều (14h-17h30)',
  'Tối (18h-21h)',
  'Giờ hành chính',
];

export function OrderFormModal({
  editingOrder,
  onClose,
  onSubmit,
}: OrderFormModalProps) {
  const datePresets = useMemo(
    () => [
      { label: 'Hôm nay', value: getTodayDateStr() },
      { label: 'Ngày mai', value: getOffsetDateStr(1) },
      { label: 'Ngày kia', value: getOffsetDateStr(2) },
    ],
    []
  );

  // Khởi tạo trực tiếp từ editingOrder (nhờ conditional mount + key ở App.tsx) -> không double-render
  const [quickPaste, setQuickPaste] = useState('');
  const [extractedPhone, setExtractedPhone] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState(
    () => editingOrder?.customerName ?? ''
  );
  const [phone, setPhone] = useState(() => editingOrder?.phone ?? '');
  const [address, setAddress] = useState(() => editingOrder?.address ?? '');
  const [note, setNote] = useState(() => editingOrder?.note ?? '');
  const [deliveryDate, setDeliveryDate] = useState(
    () => editingOrder?.deliveryDate ?? datePresets[1].value
  );
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState(
    () => editingOrder?.deliveryTimeSlot ?? 'Sáng (8h-11h30)'
  );
  const [codRaw, setCodRaw] = useState(() =>
    editingOrder && editingOrder.codAmount > 0 ? String(editingOrder.codAmount) : ''
  );
  const [isPaid, setIsPaid] = useState(() => editingOrder?.isPaid ?? false);
  const [isPacked, setIsPacked] = useState(() => editingOrder?.isPacked ?? false);
  const [error, setError] = useState('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const handleQuickPasteChange = (value: string) => {
    setQuickPaste(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setExtractedPhone(null);
      return;
    }

    const foundPhone = extractVietnamesePhone(trimmed);
    setExtractedPhone(foundPhone);
    if (foundPhone) {
      setPhone(foundPhone);
    }
    setNote(trimmed);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError('Vui lòng nhập tên khách hàng.');
      return;
    }
    if (!deliveryDate) {
      setError('Vui lòng chọn ngày giao hàng.');
      return;
    }

    const numericCod = Number(codRaw.replace(/\D/g, '')) || 0;

    onSubmit({
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      deliveryDate,
      deliveryTimeSlot: deliveryTimeSlot.trim(),
      codAmount: numericCod,
      isPaid,
      isPacked,
      isDelivered: editingOrder ? editingOrder.isDelivered : false,
    });
  };

  const parsedCod = Number(codRaw.replace(/\D/g, '')) || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-form-title"
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl ring-1 ring-slate-200 animate-modal-pop sm:max-w-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <h2 id="order-form-title" className="text-base font-bold text-slate-900">
            {editingOrder ? 'Chỉnh sửa đơn hàng' : 'Thêm đơn hàng mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng biểu mẫu"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="shipnote-order-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-5"
        >
          <div className="space-y-3.5">
            {/* Smart Quick Paste Box */}
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="quick-paste-input"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  Dán nhanh tin nhắn khách
                </label>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600">
                  <Sparkles className="h-3 w-3" />
                  Tự bắt SĐT VN
                </span>
              </div>
              <textarea
                id="quick-paste-input"
                rows={2}
                value={quickPaste}
                onChange={(e) => handleQuickPasteChange(e.target.value)}
                placeholder="Dán tin nhắn khách vào đây để tự trích xuất SĐT và điền ghi chú..."
                className="w-full resize-none rounded-lg border border-indigo-200/80 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500"
              />
              {quickPaste.trim() && (
                <div className="mt-1.5 text-[11px]">
                  {extractedPhone ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Đã trích xuất SĐT: {extractedPhone}
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      Đã điền vào Ghi chú (chưa thấy SĐT 10 số).
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Customer Name & Phone */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tên khách hàng <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="VD: Chị Minh Anh"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Số điện thoại
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912345678"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none transition-colors focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Địa chỉ giao hàng
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-500"
              />
            </div>

            {/* Product / Note */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nội dung đơn / Ghi chú
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tên sản phẩm, số lượng, size, dặn shipper..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-500"
              />
            </div>

            {/* Delivery Date & COD side-by-side on desktop */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                  <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    Ngày giao <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {datePresets.map((chip) => (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => setDeliveryDate(chip.value)}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          deliveryDate === chip.value
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="date"
                  required
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="block w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-500"
                />
              </div>

              <div className="min-w-0">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Tiền thu hộ COD (VNĐ)
                  </label>
                  {parsedCod > 0 && !isPaid && (
                    <span className="text-xs font-bold text-indigo-600 tabular-nums">
                      {formatVND(parsedCod)}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={codRaw}
                  onChange={(e) => setCodRaw(e.target.value.replace(/[^\d]/g, ''))}
                  disabled={isPaid}
                  placeholder={isPaid ? 'Khách đã chuyển khoản' : 'VD: 350000'}
                  className={`w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums outline-none transition-colors ${
                    isPaid
                      ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                      : 'bg-white text-slate-900 focus:border-indigo-500'
                  }`}
                />
              </div>
            </div>

            {/* Delivery Time Slot */}
            <div>
              <label className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                Khung giờ giao
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {TIME_SLOT_PRESETS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setDeliveryTimeSlot(slot)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      deliveryTimeSlot === slot
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={deliveryTimeSlot}
                onChange={(e) => setDeliveryTimeSlot(e.target.value)}
                placeholder="Hoặc nhập khung giờ tùy chỉnh (VD: Trước 16h30)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-500"
              />
            </div>

            {/* Checkboxes */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 transition-colors hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-xs font-semibold text-slate-700">Đã chuyển khoản</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 transition-colors hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={isPacked}
                  onChange={(e) => setIsPacked(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-semibold text-slate-700">Đã đóng gói</span>
              </label>
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </p>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-white px-5 py-3.5 sm:rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="shipnote-order-form"
            className="flex-1 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 sm:flex-none"
          >
            {editingOrder ? 'Lưu thay đổi' : 'Tạo đơn hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
