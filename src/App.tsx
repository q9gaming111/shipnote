import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  PackageOpen,
  Truck,
  AlertTriangle,
  ChevronRight,
  RotateCcw,
  Inbox,
  CheckCircle2,
  Loader2,
  Database,
} from 'lucide-react';
import type {
  DashboardTab,
  Order,
  OrderInput,
  TelegramState,
  UserProfile,
} from './types/order';
import { isSupabaseConfigured } from './lib/supabase';
import { authService } from './services/authService';
import { profileService } from './services/profileService';
import { orderService } from './services/orderService';
import { getOffsetDateStr, getTodayDateStr } from './utils/date';
import {
  buildShipperCopyText,
  copyToClipboard,
  normalizeSearchText,
} from './utils/format';
import { Header, type MainScreen } from './components/Header';
import { StatsBar } from './components/StatsBar';
import { SearchAndTabs } from './components/SearchAndTabs';
import { OrderCard } from './components/OrderCard';
import { OrderFormModal } from './components/OrderFormModal';
import { ReportScreen } from './components/ReportScreen';
import { TelegramModal } from './components/TelegramModal';
import { AuthView } from './components/AuthView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, type ToastItem } from './components/Toast';

const TELEGRAM_STORAGE_KEY = 'shipnote_telegram_v1';
const USER_STORAGE_KEY = 'shipnote_user_v1';

const DEFAULT_TELEGRAM: TelegramState = {
  connected: false,
  chatId: null,
  username: '',
  notifyEveningPack: true,
  notifyMorningUrgent: true,
};

const ORDER_GRID_CLASS =
  'grid grid-cols-1 items-start gap-3.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4';

function loadLocalTelegramState(): TelegramState {
  try {
    const raw = localStorage.getItem(TELEGRAM_STORAGE_KEY);
    if (!raw) return DEFAULT_TELEGRAM;
    return { ...DEFAULT_TELEGRAM, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TELEGRAM;
  }
}

function loadLocalUserProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [view, setView] = useState<'dashboard' | 'report' | 'auth'>('dashboard');
  const [reportRefreshKey, setReportRefreshKey] = useState(0);
  const [user, setUser] = useState<UserProfile | null>(() =>
    isSupabaseConfigured ? null : loadLocalUserProfile()
  );

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);

  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);

  const [telegramOpen, setTelegramOpen] = useState(false);
  const [telegram, setTelegram] = useState<TelegramState>(() =>
    isSupabaseConfigured ? DEFAULT_TELEGRAM : loadLocalTelegramState()
  );
  const [isRefreshingTelegram, setIsRefreshingTelegram] = useState(false);
  const [isSendingTestTelegram, setIsSendingTestTelegram] = useState(false);

  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const todayStr = getTodayDateStr();
  const tomorrowStr = getOffsetDateStr(1);

  const showToast = useCallback(
    (
      message: string,
      options?: {
        type?: ToastItem['type'];
        actionLabel?: string;
        onAction?: () => void;
      }
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: String(Date.now()),
        message,
        type: options?.type ?? 'success',
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  // 1. Khởi tạo Supabase Auth session & lắng nghe onAuthStateChange
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let mounted = true;
    authService
      .getSessionUser()
      .then((sessionUser) => {
        if (!mounted) return;
        setUser(sessionUser);
        setView(sessionUser ? 'dashboard' : 'auth');
        setAuthReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthReady(true);
      });

    const unsubscribe = authService.onAuthStateChange((nextUser) => {
      if (!mounted) return;
      setUser(nextUser);
      if (nextUser) {
        setView('dashboard');
      } else {
        setOrders([]);
        setTelegram(DEFAULT_TELEGRAM);
        setView('auth');
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // 2. Đồng bộ trạng thái Telegram từ bảng profiles
  const refreshTelegramProfile = useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured || !user) return;
      setIsRefreshingTelegram(true);
      try {
        const profile = await profileService.getProfile(user.id);
        const connected = Boolean(profile?.telegram_chat_id);
        setTelegram((prev) => ({
          ...prev,
          connected,
          chatId: profile?.telegram_chat_id ?? null,
          username: profile?.telegram_username ?? '',
        }));
        if (!silent) {
          showToast(
            connected
              ? `Telegram đã kết nối (${profile?.telegram_username || 'Chat ID đã lưu'})`
              : 'Chưa thấy kết nối Telegram. Hãy bấm Start trong bot rồi thử lại.',
            { type: connected ? 'success' : 'info' }
          );
        }
      } catch (err) {
        if (!silent) {
          showToast(
            err instanceof Error ? err.message : 'Không thể làm mới trạng thái Telegram.',
            { type: 'error' }
          );
        }
      } finally {
        setIsRefreshingTelegram(false);
      }
    },
    [user, showToast]
  );

  // 3. Tải danh sách đơn hàng + profile
  useEffect(() => {
    if (!authReady) return;
    if (isSupabaseConfigured && !user) {
      setIsLoadingOrders(false);
      return;
    }

    let active = true;
    setIsLoadingOrders(true);

    orderService
      .listOrders()
      .then((data) => {
        if (!active) return;
        setOrders(data);
      })
      .catch((err) => {
        if (!active) return;
        showToast(
          err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng.',
          { type: 'error' }
        );
      })
      .finally(() => {
        if (active) setIsLoadingOrders(false);
      });

    if (isSupabaseConfigured && user) {
      void refreshTelegramProfile(true);
    }

    return () => {
      active = false;
    };
  }, [authReady, user, refreshTelegramProfile, showToast]);

  // Telegram handlers
  const handleUpdateMockTelegram = (next: TelegramState) => {
    setTelegram(next);
    try {
      localStorage.setItem(TELEGRAM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    if (next.connected !== telegram.connected) {
      showToast(
        next.connected
          ? 'Đã mô phỏng kết nối Telegram thành công!'
          : 'Đã ngắt kết nối Telegram.',
        { type: next.connected ? 'success' : 'info' }
      );
    }
  };

  const handleSendTestTelegram = async () => {
    if (!user || !isSupabaseConfigured) return;
    setIsSendingTestTelegram(true);
    try {
      const result = await profileService.sendTestReminder(user.id);
      showToast(result.message, { type: 'success' });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gửi tin nhắn test thất bại.',
        { type: 'error' }
      );
    } finally {
      setIsSendingTestTelegram(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    if (!user || !isSupabaseConfigured) return;
    try {
      await profileService.disconnectTelegram(user.id);
      setTelegram((prev) => ({
        ...prev,
        connected: false,
        chatId: null,
        username: '',
      }));
      showToast('Đã ngắt kết nối Telegram.', { type: 'info' });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể ngắt kết nối Telegram.',
        { type: 'error' }
      );
    }
  };

  // Auth handlers
  const handleLoginSuccess = (profile: UserProfile) => {
    setUser(profile);
    if (!isSupabaseConfigured) {
      try {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
      } catch {
        // Ignore
      }
    }
    setView('dashboard');
    showToast(`Chào mừng ${profile.name} đến với ShipNote!`);
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await authService.signOut();
      setUser(null);
      setOrders([]);
      setTelegram(DEFAULT_TELEGRAM);
      setView('auth');
    } else {
      setUser(null);
      try {
        localStorage.removeItem(USER_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    showToast('Đã đăng xuất khỏi tài khoản.', { type: 'info' });
  };

  // Search filter
  const searchedOrders = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) return orders;
    return orders.filter((order) => {
      const haystack = normalizeSearchText(
        `${order.customerName} ${order.phone} ${order.address} ${order.note}`
      );
      return haystack.includes(q);
    });
  }, [orders, searchQuery]);

  // Derived lists for tabs
  const {
    needPackNow,
    deliverTodayPacked,
    upcomingOrders,
    overdueOrders,
    deliveredOrders,
    allSortedOrders,
  } = useMemo(() => {
    const needPack = searchedOrders
      .filter(
        (o) =>
          !o.isDelivered &&
          !o.isPacked &&
          (o.deliveryDate === todayStr || o.deliveryDate === tomorrowStr)
      )
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

    const deliverToday = searchedOrders
      .filter((o) => !o.isDelivered && o.isPacked && o.deliveryDate === todayStr)
      .sort((a, b) => a.deliveryTimeSlot.localeCompare(b.deliveryTimeSlot));

    const upcoming = searchedOrders
      .filter((o) => !o.isDelivered && o.deliveryDate > todayStr)
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

    const overdue = searchedOrders
      .filter((o) => !o.isDelivered && o.deliveryDate < todayStr)
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

    const delivered = searchedOrders
      .filter((o) => o.isDelivered)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const allSorted = [...searchedOrders].sort((a, b) => {
      if (a.isDelivered !== b.isDelivered) return a.isDelivered ? 1 : -1;
      return a.deliveryDate.localeCompare(b.deliveryDate);
    });

    return {
      needPackNow: needPack,
      deliverTodayPacked: deliverToday,
      upcomingOrders: upcoming,
      overdueOrders: overdue,
      deliveredOrders: delivered,
      allSortedOrders: allSorted,
    };
  }, [searchedOrders, todayStr, tomorrowStr]);

  // Top stats
  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => !o.isDelivered);
    const needPackCount = activeOrders.filter((o) => !o.isPacked).length;
    const urgentOrOverdueCount = activeOrders.filter(
      (o) =>
        o.deliveryDate < todayStr || (o.deliveryDate === todayStr && !o.isPacked)
    ).length;

    const todayActive = activeOrders.filter((o) => o.deliveryDate === todayStr);
    const todayDeliverCount = todayActive.length;
    const todayPackedCount = todayActive.filter((o) => o.isPacked).length;
    const todayCodTotal = todayActive
      .filter((o) => !o.isPaid)
      .reduce((sum, o) => sum + (o.codAmount || 0), 0);

    return {
      needPackCount,
      urgentOrOverdueCount,
      todayDeliverCount,
      todayPackedCount,
      todayCodTotal,
    };
  }, [orders, todayStr]);

  const tabCounts = useMemo(
    () => ({
      today: needPackNow.length + deliverTodayPacked.length,
      upcoming: upcomingOrders.length,
      overdue: overdueOrders.length,
      delivered: deliveredOrders.length,
      all: allSortedOrders.length,
    }),
    [
      needPackNow.length,
      deliverTodayPacked.length,
      upcomingOrders.length,
      overdueOrders.length,
      deliveredOrders.length,
      allSortedOrders.length,
    ]
  );

  // Order CRUD Handlers (memoized with useCallback so React.memo OrderCard never re-renders on modal open)
  const handleCreateOrUpdateOrder = useCallback(
    async (input: OrderInput) => {
      try {
        if (editingOrder) {
          const updated = await orderService.updateOrder(editingOrder.id, input);
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          showToast(`Đã cập nhật đơn của ${updated.customerName}`);
        } else {
          const created = await orderService.createOrder(input);
          setOrders((prev) => [created, ...prev]);
          showToast(`Đã thêm đơn mới cho ${created.customerName}`);
        }
        setFormOpen(false);
        setEditingOrder(null);
        setReportRefreshKey((k) => k + 1);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không thể lưu đơn hàng.',
          { type: 'error' }
        );
      }
    },
    [editingOrder, showToast]
  );

  const handleTogglePacked = useCallback(
    async (order: Order) => {
      try {
        const updated = await orderService.togglePacked(order.id);
        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        showToast(
          updated.isPacked
            ? `Đã gói đơn ${updated.customerName}`
            : `Đã chuyển ${updated.customerName} về Chưa gói`,
          { type: updated.isPacked ? 'success' : 'info' }
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không thể đổi trạng thái gói hàng.',
          { type: 'error' }
        );
      }
    },
    [showToast]
  );

  const handleSetDelivered = useCallback(
    async (order: Order, isDelivered: boolean) => {
      try {
        const updated = await orderService.setDelivered(order.id, isDelivered);
        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        if (isDelivered) {
          showToast(`Đã giao đơn của ${updated.customerName}`, {
            type: 'success',
            actionLabel: 'Hoàn tác',
            onAction: () => {
              void handleSetDelivered(updated, false);
            },
          });
        } else {
          showToast(`Đã hoàn tác trạng thái giao của ${updated.customerName}`, {
            type: 'info',
          });
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không thể cập nhật trạng thái giao.',
          { type: 'error' }
        );
      }
    },
    [showToast]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingOrder) return;
    const target = deletingOrder;
    try {
      await orderService.deleteOrder(target.id);
      setOrders((prev) => prev.filter((o) => o.id !== target.id));
      setDeletingOrder(null);
      showToast(`Đã xóa đơn của ${target.customerName}`, { type: 'info' });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa đơn hàng.',
        { type: 'error' }
      );
    }
  }, [deletingOrder, showToast]);

  const handleCopyShipper = useCallback(
    async (order: Order) => {
      const text = buildShipperCopyText(order);
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast('Đã copy thông tin gửi shipper!');
      } else {
        showToast('Không thể copy tự động trên trình duyệt này.', { type: 'error' });
      }
    },
    [showToast]
  );

  const handleSeedOrResetDemo = useCallback(async () => {
    try {
      const fresh = await orderService.resetDemoData();
      setOrders(fresh);
      setSearchQuery('');
      setActiveTab('today');
      showToast(
        isSupabaseConfigured
          ? 'Đã thêm 8 đơn hàng mẫu vào tài khoản của bạn!'
          : 'Đã khôi phục 8 đơn hàng mẫu để test!',
        { type: 'info' }
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tạo dữ liệu mẫu.',
        { type: 'error' }
      );
    }
  }, [showToast]);

  const openAddModal = useCallback(() => {
    setEditingOrder(null);
    setFormOpen(true);
  }, []);

  const openEditModal = useCallback((order: Order) => {
    setEditingOrder(order);
    setFormOpen(true);
  }, []);

  const handleRequestDelete = useCallback((order: Order) => {
    setDeletingOrder(order);
  }, []);

  const closeFormModal = useCallback(() => {
    setFormOpen(false);
    setEditingOrder(null);
  }, []);

  // Màn hình loading phiên đăng nhập Supabase ban đầu
  if (!authReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-50 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Đang kết nối ShipNote...</p>
      </div>
    );
  }

  // Khi có Supabase mà chưa đăng nhập, hoặc người dùng chủ động mở màn hình Auth
  if (view === 'auth' || (isSupabaseConfigured && !user)) {
    return (
      <>
        <AuthView
          currentUser={user}
          onLoginSuccess={handleLoginSuccess}
          onLogout={handleLogout}
          onSkipToDemo={() => setView('dashboard')}
        />
        <Toast toast={toast} onDismiss={dismissToast} />
      </>
    );
  }

  const activeMainScreen: MainScreen = view === 'report' ? 'report' : 'dashboard';

  return (
    <div className="min-h-dvh bg-slate-50 pb-24 sm:pb-12">
      <Header
        activeScreen={activeMainScreen}
        onChangeScreen={(screen) => setView(screen)}
        telegram={telegram}
        user={user}
        onOpenTelegram={() => setTelegramOpen(true)}
        onOpenAuth={() => setView('auth')}
        onAddOrder={openAddModal}
      />

      <main className="w-full space-y-5 px-4 pt-4 sm:px-6 sm:pt-5 lg:px-8">
        {view === 'report' ? (
          <ReportScreen
            refreshTrigger={reportRefreshKey}
            onNotify={showToast}
          />
        ) : (
          <>
        {/* 3 Compact Stat Cards */}
        <StatsBar
          needPackCount={stats.needPackCount}
          urgentOrOverdueCount={stats.urgentOrOverdueCount}
          todayDeliverCount={stats.todayDeliverCount}
          todayPackedCount={stats.todayPackedCount}
          todayCodTotal={stats.todayCodTotal}
        />

        {/* Single-Row Toolbar: Filter Tabs & Quick Search */}
        <SearchAndTabs
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={tabCounts}
        />

        {/* Content Area */}
        {isLoadingOrders ? (
          <div className={ORDER_GRID_CLASS}>
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : activeTab === 'today' ? (
          <div className="space-y-6">
            {/* Overdue Alert Banner */}
            {overdueOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('overdue')}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-left transition-colors hover:bg-red-100/80"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                  <p className="text-xs font-semibold text-red-800 sm:text-sm">
                    Có {overdueOrders.length} đơn quá hạn chưa giao — Bấm để xem ngay
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-red-500" />
              </button>
            )}

            {/* Section 1: Cần gói ngay */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PackageOpen className="h-4 w-4 text-amber-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Cần gói ngay
                  </h2>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 tabular-nums">
                    {needPackNow.length}
                  </span>
                </div>
                <span className="hidden text-xs text-slate-400 sm:inline">
                  Hôm nay &amp; ngày mai chưa đóng gói
                </span>
              </div>

              {needPackNow.length > 0 ? (
                <div className={ORDER_GRID_CLASS}>
                  {needPackNow.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      todayStr={todayStr}
                      onTogglePacked={handleTogglePacked}
                      onSetDelivered={handleSetDelivered}
                      onCopyShipper={handleCopyShipper}
                      onEdit={openEditModal}
                      onDelete={handleRequestDelete}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-3.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>Đã gói xong toàn bộ đơn hôm nay và ngày mai.</span>
                </div>
              )}
            </section>

            {/* Section 2: Cần giao hôm nay */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Cần giao hôm nay
                  </h2>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 tabular-nums">
                    {deliverTodayPacked.length}
                  </span>
                </div>
                <span className="hidden text-xs text-slate-400 sm:inline">
                  Đã đóng gói, sẵn sàng giao shipper
                </span>
              </div>

              {deliverTodayPacked.length > 0 ? (
                <div className={ORDER_GRID_CLASS}>
                  {deliverTodayPacked.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      todayStr={todayStr}
                      onTogglePacked={handleTogglePacked}
                      onSetDelivered={handleSetDelivered}
                      onCopyShipper={handleCopyShipper}
                      onEdit={openEditModal}
                      onDelete={handleRequestDelete}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-500">
                  Chưa có đơn nào đã gói để giao hôm nay. Gạt nút <strong>Chưa gói</strong> ở trên khi bạn đóng gói xong!
                </div>
              )}
            </section>
          </div>
        ) : (
          <OrderListSection
            orders={
              activeTab === 'upcoming'
                ? upcomingOrders
                : activeTab === 'overdue'
                  ? overdueOrders
                  : activeTab === 'delivered'
                    ? deliveredOrders
                    : allSortedOrders
            }
            emptyTitle={
              searchQuery
                ? 'Không tìm thấy đơn hàng phù hợp'
                : activeTab === 'overdue'
                  ? 'Không có đơn quá hạn!'
                  : activeTab === 'upcoming'
                    ? 'Chưa có đơn sắp tới'
                    : activeTab === 'delivered'
                      ? 'Chưa có đơn đã giao'
                      : 'Danh sách đơn hàng trống'
            }
            emptyDescription={
              searchQuery
                ? 'Thử đổi từ khóa tìm kiếm hoặc xóa bộ lọc hiện tại.'
                : 'Bấm nút Thêm đơn để tạo đơn giao hàng mới.'
            }
            todayStr={todayStr}
            onTogglePacked={handleTogglePacked}
            onSetDelivered={handleSetDelivered}
            onCopyShipper={handleCopyShipper}
            onEdit={openEditModal}
            onDelete={handleRequestDelete}
            onAddNew={openAddModal}
          />
        )}
          </>
        )}

        {/* Footer */}
        <footer className="flex flex-col items-center justify-between gap-2 border-t border-slate-200/80 pt-4 text-xs text-slate-400 sm:flex-row">
          {isSupabaseConfigured ? (
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-emerald-500" />
              ShipNote Cloud • Đồng bộ dữ liệu qua Supabase
            </span>
          ) : (
            <span>ShipNote Demo • Lưu dữ liệu cục bộ (localStorage)</span>
          )}

          {!isSupabaseConfigured && (
            <button
              type="button"
              onClick={() => void handleSeedOrResetDemo()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Khôi phục dữ liệu mẫu
            </button>
          )}
        </footer>
      </main>

      {/* Mobile Floating Action Button (Desktop uses Header CTA) */}
      <button
        type="button"
        onClick={openAddModal}
        aria-label="Thêm đơn hàng mới"
        className="fixed right-4 bottom-5 z-30 inline-flex h-13 w-13 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-colors hover:bg-indigo-700 sm:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Conditionally Mounted Modals (Zero overhead when closed, zero double-render on open) */}
      {formOpen && (
        <OrderFormModal
          key={editingOrder?.id ?? 'new'}
          editingOrder={editingOrder}
          onClose={closeFormModal}
          onSubmit={handleCreateOrUpdateOrder}
        />
      )}

      {telegramOpen && (
        <TelegramModal
          open={telegramOpen}
          telegram={telegram}
          user={user}
          isRefreshing={isRefreshingTelegram}
          isSendingTest={isSendingTestTelegram}
          onClose={() => setTelegramOpen(false)}
          onUpdateMock={handleUpdateMockTelegram}
          onRefreshStatus={() => refreshTelegramProfile(false)}
          onSendTest={handleSendTestTelegram}
          onDisconnect={handleDisconnectTelegram}
        />
      )}

      {deletingOrder && (
        <ConfirmDialog
          open={true}
          title="Xác nhận xóa đơn hàng"
          description={`Bạn có chắc muốn xóa đơn của "${deletingOrder.customerName}"? Hành động này không thể hoàn tác.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingOrder(null)}
        />
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

interface OrderListSectionProps {
  orders: Order[];
  emptyTitle: string;
  emptyDescription: string;
  todayStr: string;
  onTogglePacked: (order: Order) => void;
  onSetDelivered: (order: Order, isDelivered: boolean) => void;
  onCopyShipper: (order: Order) => void;
  onEdit: (order: Order) => void;
  onDelete: (order: Order) => void;
  onAddNew: () => void;
}

function OrderListSection({
  orders,
  emptyTitle,
  emptyDescription,
  todayStr,
  onTogglePacked,
  onSetDelivered,
  onCopyShipper,
  onEdit,
  onDelete,
  onAddNew,
}: OrderListSectionProps) {
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
          <Inbox className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-slate-800">{emptyTitle}</h3>
        <p className="mt-1 max-w-xs text-xs text-slate-500">{emptyDescription}</p>
        <button
          type="button"
          onClick={onAddNew}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Thêm đơn hàng mới
        </button>
      </div>
    );
  }

  return (
    <div className={ORDER_GRID_CLASS}>
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          todayStr={todayStr}
          onTogglePacked={onTogglePacked}
          onSetDelivered={onSetDelivered}
          onCopyShipper={onCopyShipper}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
