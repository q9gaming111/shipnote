import { supabase } from '../lib/supabase';
import type { Order, OrderInput, OrderUpdate } from '../types/order';
import { createInitialMockOrders } from './mockData';

const STORAGE_KEY = 'shipnote_orders_v1';

interface OrderDbRow {
  id: string;
  user_id: string;
  customer_name: string;
  phone: string;
  address: string;
  note: string;
  delivery_date: string;
  delivery_time_slot: string;
  cod_amount: number;
  is_paid: boolean;
  is_packed: boolean;
  status: 'pending' | 'delivered';
  reminded_before_1_day: boolean;
  reminded_same_day: boolean;
  created_at: string;
  updated_at?: string | null;
}

function mapRowToOrder(row: OrderDbRow): Order {
  return {
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone ?? '',
    address: row.address ?? '',
    note: row.note ?? '',
    deliveryDate: row.delivery_date,
    deliveryTimeSlot: row.delivery_time_slot ?? '',
    codAmount: Number(row.cod_amount) || 0,
    isPaid: Boolean(row.is_paid),
    isPacked: Boolean(row.is_packed),
    isDelivered: row.status === 'delivered',
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

// ============================================================================
// LocalStorage Fallback (chỉ dùng khi chưa cấu hình VITE_SUPABASE_URL / KEY)
// ============================================================================

function readLocalStorage(): Order[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seeded = createInitialMockOrders();
      writeLocalStorage(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Order[]) : [];
  } catch {
    const fallback = createInitialMockOrders();
    writeLocalStorage(fallback);
    return fallback;
  }
}

function writeLocalStorage(orders: Order[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore quota errors in private browsing mode
  }
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function getCurrentUserId(): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase chưa được cấu hình.');
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }
  return data.user.id;
}

// ============================================================================
// ShipNote Order CRUD Service (Supabase thật + fallback localStorage)
// ============================================================================

export const orderService = {
  async listOrders(): Promise<Order[]> {
    if (!supabase) {
      return readLocalStorage();
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Không thể tải danh sách đơn hàng: ${error.message}`);
    }

    return ((data ?? []) as OrderDbRow[]).map(mapRowToOrder);
  },

  async createOrder(input: OrderInput): Promise<Order> {
    if (!supabase) {
      const orders = readLocalStorage();
      const now = new Date().toISOString();
      const newOrder: Order = {
        ...input,
        id: generateLocalId(),
        createdAt: now,
        updatedAt: now,
      };
      writeLocalStorage([newOrder, ...orders]);
      return newOrder;
    }

    const userId = await getCurrentUserId();
    const { data, error } = await supabase
      .from('orders')
      .insert({
        user_id: userId,
        customer_name: input.customerName,
        phone: input.phone,
        address: input.address,
        note: input.note,
        delivery_date: input.deliveryDate,
        delivery_time_slot: input.deliveryTimeSlot,
        cod_amount: Math.max(0, Math.round(input.codAmount || 0)),
        is_paid: input.isPaid,
        is_packed: input.isPacked,
        status: input.isDelivered ? 'delivered' : 'pending',
      })
      .select('*')
      .single();

    if (error) {
      throw new Error(`Không thể tạo đơn hàng: ${error.message}`);
    }

    return mapRowToOrder(data as OrderDbRow);
  },

  async updateOrder(id: string, patch: OrderUpdate): Promise<Order> {
    if (!supabase) {
      const orders = readLocalStorage();
      const index = orders.findIndex((o) => o.id === id);
      if (index === -1) {
        throw new Error(`Không tìm thấy đơn hàng với id: ${id}`);
      }
      const updated: Order = {
        ...orders[index],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      const next = [...orders];
      next[index] = updated;
      writeLocalStorage(next);
      return updated;
    }

    const dbPatch: Record<string, unknown> = {};
    if (patch.customerName !== undefined) dbPatch.customer_name = patch.customerName;
    if (patch.phone !== undefined) dbPatch.phone = patch.phone;
    if (patch.address !== undefined) dbPatch.address = patch.address;
    if (patch.note !== undefined) dbPatch.note = patch.note;
    if (patch.deliveryDate !== undefined) {
      dbPatch.delivery_date = patch.deliveryDate;
      // Nếu đổi ngày giao thì reset cờ nhắc lịch để hệ thống nhắc lại đúng ngày mới
      dbPatch.reminded_before_1_day = false;
      dbPatch.reminded_same_day = false;
    }
    if (patch.deliveryTimeSlot !== undefined) {
      dbPatch.delivery_time_slot = patch.deliveryTimeSlot;
    }
    if (patch.codAmount !== undefined) {
      dbPatch.cod_amount = Math.max(0, Math.round(patch.codAmount || 0));
    }
    if (patch.isPaid !== undefined) dbPatch.is_paid = patch.isPaid;
    if (patch.isPacked !== undefined) dbPatch.is_packed = patch.isPacked;
    if (patch.isDelivered !== undefined) {
      dbPatch.status = patch.isDelivered ? 'delivered' : 'pending';
    }

    const { data, error } = await supabase
      .from('orders')
      .update(dbPatch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Không thể cập nhật đơn hàng: ${error.message}`);
    }

    return mapRowToOrder(data as OrderDbRow);
  },

  async deleteOrder(id: string): Promise<void> {
    if (!supabase) {
      const orders = readLocalStorage();
      writeLocalStorage(orders.filter((o) => o.id !== id));
      return;
    }

    const { error } = await supabase.from('orders').delete().eq('id', id);
    if (error) {
      throw new Error(`Không thể xóa đơn hàng: ${error.message}`);
    }
  },

  async togglePacked(id: string): Promise<Order> {
    if (!supabase) {
      const orders = readLocalStorage();
      const target = orders.find((o) => o.id === id);
      if (!target) {
        throw new Error(`Không tìm thấy đơn hàng với id: ${id}`);
      }
      return this.updateOrder(id, { isPacked: !target.isPacked });
    }

    const { data: current, error: fetchError } = await supabase
      .from('orders')
      .select('is_packed')
      .eq('id', id)
      .single();

    if (fetchError || !current) {
      throw new Error(`Không tìm thấy đơn hàng: ${fetchError?.message ?? id}`);
    }

    return this.updateOrder(id, { isPacked: !current.is_packed });
  },

  async setDelivered(id: string, isDelivered: boolean): Promise<Order> {
    return this.updateOrder(id, {
      isDelivered,
      ...(isDelivered ? { isPacked: true } : {}),
    });
  },

  async resetDemoData(): Promise<Order[]> {
    const seeded = createInitialMockOrders();

    if (!supabase) {
      writeLocalStorage(seeded);
      return seeded;
    }

    const userId = await getCurrentUserId();
    const rows = seeded.map((item) => ({
      user_id: userId,
      customer_name: item.customerName,
      phone: item.phone,
      address: item.address,
      note: item.note,
      delivery_date: item.deliveryDate,
      delivery_time_slot: item.deliveryTimeSlot,
      cod_amount: item.codAmount,
      is_paid: item.isPaid,
      is_packed: item.isPacked,
      status: item.isDelivered ? 'delivered' : 'pending',
    }));

    const { error } = await supabase.from('orders').insert(rows);
    if (error) {
      throw new Error(`Không thể thêm đơn mẫu: ${error.message}`);
    }

    return this.listOrders();
  },
};
