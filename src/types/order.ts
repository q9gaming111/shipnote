export type OrderStatus = 'pending' | 'delivering' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  note: string;
  /** Local date string in YYYY-MM-DD format */
  deliveryDate: string;
  deliveryTimeSlot: string;
  codAmount: number;
  isPaid: boolean;
  isPacked: boolean;
  isDelivered: boolean;
  /** Raw order status from DB (defaults to 'delivered' | 'pending' when absent) */
  status?: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export type OrderInput = Omit<Order, 'id' | 'createdAt' | 'updatedAt'>;
export type OrderUpdate = Partial<OrderInput>;

export interface ReportQueryFilters {
  startDate?: string;
  endDate?: string;
  status?: 'all' | OrderStatus;
}

export type DashboardTab = 'today' | 'upcoming' | 'overdue' | 'delivered' | 'all';

export type OrderVisualStatus =
  | 'overdue'
  | 'urgent'
  | 'unpacked'
  | 'packed'
  | 'delivered';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  shopName?: string;
}

export interface TelegramState {
  connected: boolean;
  chatId: string | null;
  username: string;
  notifyEveningPack: boolean;
  notifyMorningUrgent: boolean;
}
