import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Hammer,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Ruler,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { formatUAH, type FurnitureProduct } from '../data/furniture';
import { DEFAULT_SITE_CONTENT, type SiteContent } from '../data/siteContent';
import {
  BackendCustomOrder,
  BackendOrder,
  CustomOrderStatusValue,
  OrderStatusValue,
  type TelegramSettingsResponse,
  apiAdminDeleteCustomOrder,
  apiAdminDeleteOrder,
  apiAdminGetCatalog,
  apiAdminGetCustomOrders,
  apiAdminGetOrders,
  apiAdminGetSiteContent,
  apiAdminGetTelegramSettings,
  apiAdminUpdateCustomOrder,
  apiAdminUpdateOrder,
  changeAdminCredentials,
  getAdminAuthStatus,
  getAdminMe,
  loginAdmin,
  setupFirstAdmin,
} from '../api';
import { CatalogManagerTab } from './admin/CatalogManagerTab';
import { SiteTextsTab } from './admin/SiteTextsTab';
import { TelegramTab } from './admin/TelegramTab';

type AdminTab = 'overview' | 'orders' | 'custom' | 'catalog' | 'texts' | 'telegram' | 'security';

interface AdminDashboardProps {
  onStorefrontUpdated: () => void;
  onExitAdmin: () => void;
}

const ORDER_STATUS_META: Record<OrderStatusValue, { label: string; colorClass: string }> = {
  new: { label: 'Нове', colorClass: 'text-[#D97706]' },
  in_production: { label: 'У роботі', colorClass: 'text-[#283D32]' },
  ready: { label: 'Готово', colorClass: 'text-[#16A34A]' },
  shipped: { label: 'Відправлено', colorClass: 'text-[#283D32]' },
  completed: { label: 'Виконано', colorClass: 'text-[#16A34A]' },
  cancelled: { label: 'Скасовано', colorClass: 'text-[#DC2626]' },
};

const CUSTOM_STATUS_META: Record<CustomOrderStatusValue, { label: string; colorClass: string }> = {
  new: { label: 'Нова заявка', colorClass: 'text-[#D97706]' },
  quoted: { label: 'Кошторис надіслано', colorClass: 'text-[#283D32]' },
  in_production: { label: 'У виробництві', colorClass: 'text-[#283D32]' },
  completed: { label: 'Завершено', colorClass: 'text-[#16A34A]' },
  cancelled: { label: 'Скасовано', colorClass: 'text-[#DC2626]' },
};

const TAB_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд', icon: LayoutDashboard },
  { id: 'orders', label: 'Замовлення', icon: ShoppingBag },
  { id: 'custom', label: 'Індивідуальні проєкти', icon: Ruler },
  { id: 'catalog', label: 'Товари та ціни', icon: Package },
  { id: 'texts', label: 'Тексти сайту', icon: FileText },
  { id: 'telegram', label: 'Telegram-бот', icon: Send },
  { id: 'security', label: 'Логін і пароль', icon: KeyRound },
];

function OrderStatusLabel({ status }: { status: OrderStatusValue }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      {status === 'completed' || status === 'ready' ? (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : status === 'shipped' ? (
        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : status === 'in_production' ? (
        <Hammer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : status === 'cancelled' ? (
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{meta.label}</span>
    </span>
  );
}

function CustomStatusLabel({ status }: { status: CustomOrderStatusValue }) {
  const meta = CUSTOM_STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      {status === 'completed' ? (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : status === 'cancelled' ? (
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : status === 'in_production' ? (
        <Hammer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{meta.label}</span>
    </span>
  );
}

export function AdminDashboard({
  onStorefrontUpdated,
  onExitAdmin,
}: AdminDashboardProps) {
  // Auth state held strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('');
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envManaged, setEnvManaged] = useState(false);

  // Login / Setup form fields
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [setupConfirmPass, setSetupConfirmPass] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Change credentials form fields
  const [currentPass, setCurrentPass] = useState('');
  const [nextUsername, setNextUsername] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [confirmNextPass, setConfirmNextPass] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [customOrders, setCustomOrders] = useState<BackendCustomOrder[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<FurnitureProduct[]>([]);
  const [defaultProductIds, setDefaultProductIds] = useState<string[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [telegramSettings, setTelegramSettings] = useState<TelegramSettingsResponse>({
    enabled: false,
    hasBotToken: false,
    botTokenMasked: '',
    chatId: '',
    source: 'none',
    updatedAt: null,
  });

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedCustomId, setSelectedCustomId] = useState<string | null>(null);
  const [orderNoteDraft, setOrderNoteDraft] = useState('');
  const [customNoteDraft, setCustomNoteDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatusValue>('all');
  const [customSearch, setCustomSearch] = useState('');
  const [customStatusFilter, setCustomStatusFilter] = useState<'all' | CustomOrderStatusValue>('all');

  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setAuthStatusLoading(true);
    void getAdminAuthStatus()
      .then((status) => {
        setNeedsSetup(status.needsSetup);
        setEnvManaged(status.envManaged);
      })
      .catch(() => {
        setError('Не вдалося зʼєднатися із сервером авторизації.');
      })
      .finally(() => setAuthStatusLoading(false));
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(t);
  }, [feedback]);

  async function loadAllAdminData(token: string) {
    setLoading(true);
    setError('');
    try {
      const [me, ordList, custList, catData, contentData, tgSettings] = await Promise.all([
        getAdminMe(token),
        apiAdminGetOrders(token),
        apiAdminGetCustomOrders(token),
        apiAdminGetCatalog(token),
        apiAdminGetSiteContent(token),
        apiAdminGetTelegramSettings(token),
      ]);
      setAdminUsername(me.username);
      setEnvManaged(me.envManaged);
      setOrders(ordList);
      setCustomOrders(custList);
      setCatalogProducts(catData.products);
      setDefaultProductIds(catData.defaultProductIds);
      setSiteContent(contentData);
      setTelegramSettings(tgSettings);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Помилка завантаження даних.';
      setError(msg);
      if (msg.includes('Сесія') || msg.includes('авторизац')) {
        setAdminToken(null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (adminToken) {
      void loadAllAdminData(adminToken);
    }
  }, [adminToken]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const selectedCustom = useMemo(
    () => customOrders.find((c) => c.id === selectedCustomId) ?? null,
    [customOrders, selectedCustomId]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    setOrderNoteDraft(selectedOrder.workshopNote || '');
    setConfirmDeleteId(null);
  }, [selectedOrder]);

  useEffect(() => {
    if (!selectedCustom) return;
    setCustomNoteDraft(selectedCustom.workshopNote || '');
    setConfirmDeleteId(null);
  }, [selectedCustom]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchQuery =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredCustom = useMemo(() => {
    const q = customSearch.trim().toLowerCase();
    return customOrders.filter((c) => {
      const matchStatus = customStatusFilter === 'all' || c.status === customStatusFilter;
      const matchQuery =
        !q ||
        c.ticketNumber.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q) ||
        c.furnitureType.toLowerCase().includes(q) ||
        c.woodSpecies.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [customOrders, customSearch, customStatusFilter]);

  const kpis = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
    const pendingCount = orders.filter(
      (o) => o.status === 'new' || o.status === 'in_production'
    ).length;
    const openCustomCount = customOrders.filter(
      (c) => c.status === 'new' || c.status === 'quoted' || c.status === 'in_production'
    ).length;
    const inStockCount = catalogProducts.filter((p) => p.inStock).length;
    return { revenue, pendingCount, openCustomCount, inStockCount };
  }, [orders, customOrders, catalogProducts]);

  async function handleSetupSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (loginPass !== setupConfirmPass) {
      setError('Паролі не співпадають.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await setupFirstAdmin(loginUser, loginPass);
      setNeedsSetup(false);
      setAdminUsername(res.username);
      setAdminToken(res.token);
      setLoginPass('');
      setSetupConfirmPass('');
      setFeedback('Адміністратора створено. Ви можете змінити логін чи пароль у вкладці «Логін і пароль».');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка налаштування.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setAuthSubmitting(true);
    try {
      const res = await loginAdmin(loginUser, loginPass);
      setAdminUsername(res.username);
      setAdminToken(res.token);
      setLoginPass('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Невірний логін або пароль.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleChangeCredentialsSubmit(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setError('');
    if (nextPass !== confirmNextPass) {
      setError('Нові паролі не співпадають.');
      return;
    }
    setSavingId('credentials');
    try {
      const res = await changeAdminCredentials(adminToken, currentPass, nextUsername, nextPass);
      setAdminToken(res.token);
      setAdminUsername(res.username);
      setCurrentPass('');
      setNextUsername('');
      setNextPass('');
      setConfirmNextPass('');
      setFeedback(`Логін («${res.username}») та пароль успішно оновлено.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося оновити логін і пароль.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveOrder(order: BackendOrder, nextStatus: OrderStatusValue, nextNote: string) {
    if (!adminToken) return;
    setSavingId(order.id);
    setError('');
    try {
      await apiAdminUpdateOrder(adminToken, order.id, nextStatus, nextNote);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, status: nextStatus, workshopNote: nextNote.trim() } : o
        )
      );
      setFeedback(`Замовлення #${order.orderNumber} оновлено`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося оновити замовлення.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleDeleteOrder(order: BackendOrder) {
    if (!adminToken) return;
    setSavingId(order.id);
    setError('');
    try {
      await apiAdminDeleteOrder(adminToken, order.id);
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      if (selectedOrderId === order.id) setSelectedOrderId(null);
      setConfirmDeleteId(null);
      setFeedback(`Замовлення #${order.orderNumber} видалено`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити замовлення.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveCustom(
    item: BackendCustomOrder,
    nextStatus: CustomOrderStatusValue,
    nextNote: string
  ) {
    if (!adminToken) return;
    setSavingId(item.id);
    setError('');
    try {
      await apiAdminUpdateCustomOrder(adminToken, item.id, nextStatus, nextNote);
      setCustomOrders((prev) =>
        prev.map((c) =>
          c.id === item.id ? { ...c, status: nextStatus, workshopNote: nextNote.trim() } : c
        )
      );
      setFeedback(`Заявку #${item.ticketNumber} оновлено`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося оновити індивідуальний проєкт.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleDeleteCustom(item: BackendCustomOrder) {
    if (!adminToken) return;
    setSavingId(item.id);
    setError('');
    try {
      await apiAdminDeleteCustomOrder(adminToken, item.id);
      setCustomOrders((prev) => prev.filter((c) => c.id !== item.id));
      if (selectedCustomId === item.id) setSelectedCustomId(null);
      setConfirmDeleteId(null);
      setFeedback(`Заявку #${item.ticketNumber} видалено`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити заявку.');
    } finally {
      setSavingId(null);
    }
  }

  const currentTabLabel = TAB_ITEMS.find((t) => t.id === activeTab)?.label ?? 'Огляд';

  if (authStatusLoading) {
    return (
      <div className="min-h-screen bg-[#F9F8F6] flex items-center justify-center p-6 text-sm text-[#524C45]">
        Перевірка доступу до адмін-панелі...
      </div>
    );
  }

  // Unauthenticated View: First-Run Setup OR Login Form
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#F9F8F6] text-[#191816] flex flex-col justify-between p-6">
        <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <span className="font-display text-2xl font-semibold">{siteContent.brandName}</span>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#524C45] hover:text-[#191816] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Повернутися на сайт</span>
          </button>
        </div>

        {needsSetup ? (
          <form
            onSubmit={handleSetupSubmit}
            className="max-w-md w-full mx-auto bg-white border border-[#E4DFD6] rounded-xl p-8 space-y-5"
          >
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#6B635B]">Перший запуск адмін-панелі</p>
              <h1 className="font-display text-2xl font-semibold text-[#191816]">
                Створіть логін і пароль
              </h1>
              <p className="text-sm text-[#524C45] leading-relaxed">
                Задайте початковий логін і пароль для входу в панель керування майстернею. Після
                входу ви зможете змінити їх у розділі «Логін і пароль».
              </p>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#191816]">Логін адміністратора *</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  pattern="[a-zA-Z0-9_.\-]+"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="Наприклад: admin"
                  autoComplete="username"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#191816]">Пароль (від 5 символів) *</span>
                <input
                  type="password"
                  required
                  minLength={5}
                  maxLength={128}
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Введіть пароль"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#191816]">Повторіть пароль *</span>
                <input
                  type="password"
                  required
                  minLength={5}
                  maxLength={128}
                  value={setupConfirmPass}
                  onChange={(e) => setSetupConfirmPass(e.target.value)}
                  placeholder="Повторіть пароль"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                />
              </label>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 px-4 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md transition-colors cursor-pointer min-h-[44px]"
            >
              {authSubmitting ? 'Збереження...' : 'Зберегти та увійти'}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleLoginSubmit}
            className="max-w-md w-full mx-auto bg-white border border-[#E4DFD6] rounded-xl p-8 space-y-5"
          >
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#6B635B]">Панель керування майстернею</p>
              <h1 className="font-display text-2xl font-semibold text-[#191816]">
                Вхід в адмін-панель
              </h1>
              <p className="text-sm text-[#524C45] leading-relaxed">
                Введіть логін та пароль адміністратора, щоб керувати замовленнями, товарами та
                текстами сайту.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#191816]">Логін *</span>
                <input
                  type="text"
                  required
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="Логін адміністратора"
                  autoComplete="username"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#191816]">Пароль *</span>
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Пароль"
                  autoComplete="current-password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                />
              </label>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 px-4 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md transition-colors cursor-pointer min-h-[44px]"
            >
              {authSubmitting ? 'Перевірка...' : 'Увійти'}
            </button>
          </form>
        )}

        <div className="text-center text-xs text-[#6B635B]">
          Майстерня авторських меблів «{siteContent.brandName}»
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#191816] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E4DFD6]">
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#E4DFD6]">
          <span className="font-display text-2xl font-semibold tracking-tight">
            {siteContent.brandName}
          </span>
          <span className="text-xs text-[#6B635B]">Майстерня</span>
        </div>

        <nav aria-label="Розділи адмін-панелі" className="flex-1 p-4 space-y-1">
          {TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#283D32] text-white'
                    : 'text-[#524C45] hover:bg-[#F2EFE9] hover:text-[#191816]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4DFD6] space-y-3">
          <div className="px-2 space-y-0.5">
            <div className="text-xs font-medium text-[#191816] truncate">
              Логін: {adminUsername}
            </div>
            <div className="text-xs text-[#6B635B]">Адміністратор майстерні</div>
          </div>

          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#191816] border border-[#E4DFD6] hover:bg-[#FAF8F5] rounded-md transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>На вітрину сайту</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#524C45] hover:text-[#191816] hover:bg-[#FAF8F5] rounded-md transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Вийти</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E4DFD6] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Відкрити навігацію адмін-панелі"
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center border border-[#E4DFD6] rounded-md cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#6B635B] hidden sm:inline">Майстерня {siteContent.brandName}</span>
              <span className="text-[#6B635B] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#191816] truncate">{currentTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAllAdminData(adminToken)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#191816] border border-[#E4DFD6] hover:bg-[#FAF8F5] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">Оновити дані</span>
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>На сайт</span>
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <nav
            aria-label="Мобільна навігація адмін-панелі"
            className="lg:hidden bg-white border-b border-[#E4DFD6] px-4 py-3 space-y-1"
          >
            {TAB_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md cursor-pointer ${
                    active ? 'bg-[#283D32] text-white' : 'text-[#524C45]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#DC2626] cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Вийти ({adminUsername})</span>
            </button>
          </nav>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center justify-between gap-4">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-xs font-semibold underline cursor-pointer"
              >
                Закрити
              </button>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className="p-3.5 bg-[#F2F5F3] border border-[#C6D8CD] rounded-lg text-sm text-[#283D32] font-medium flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E4DFD6] rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E4DFD6]">
                <div className="p-5 space-y-1">
                  <div className="text-xs text-[#6B635B]">Сума активних замовлень</div>
                  <div className="font-display text-2xl font-semibold text-[#191816] tabular-nums">
                    {formatUAH(kpis.revenue)}
                  </div>
                </div>
                <div className="p-5 space-y-1">
                  <div className="text-xs text-[#6B635B]">Замовлення в роботі</div>
                  <div className="font-display text-2xl font-semibold text-[#191816] tabular-nums">
                    {kpis.pendingCount}
                  </div>
                </div>
                <div className="p-5 space-y-1">
                  <div className="text-xs text-[#6B635B]">Відкриті індивідуальні проєкти</div>
                  <div className="font-display text-2xl font-semibold text-[#191816] tabular-nums">
                    {kpis.openCustomCount}
                  </div>
                </div>
                <div className="p-5 space-y-1">
                  <div className="text-xs text-[#6B635B]">Моделей у наявності</div>
                  <div className="font-display text-2xl font-semibold text-[#191816] tabular-nums">
                    {kpis.inStockCount} / {catalogProducts.length}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E4DFD6] rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E4DFD6] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#191816]">Останні замовлення</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-medium text-[#283D32] hover:underline cursor-pointer"
                    >
                      Усі замовлення
                    </button>
                  </div>

                  {loading ? (
                    <div className="p-5 space-y-3">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="h-9 bg-[#F2EFE9] rounded-sm animate-pulse" />
                      ))}
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#6B635B]">
                      Оформлених замовлень поки немає.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F0ECE4]">
                      {orders.slice(0, 5).map((ord) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(ord.id);
                            setActiveTab('orders');
                          }}
                          className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#191816] truncate tabular-nums">
                              #{ord.orderNumber} · {ord.customerName}
                            </div>
                            <div className="text-xs text-[#6B635B] truncate">{ord.city}</div>
                          </div>
                          <div className="flex items-center gap-4 shrink-0">
                            <OrderStatusLabel status={ord.status} />
                            <span className="text-sm font-semibold text-[#191816] tabular-nums">
                              {formatUAH(ord.total)}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E4DFD6] rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E4DFD6] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#191816]">Останні індивідуальні заявки</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('custom')}
                      className="text-xs font-medium text-[#283D32] hover:underline cursor-pointer"
                    >
                      Усі проєкти
                    </button>
                  </div>

                  {loading ? (
                    <div className="p-5 space-y-3">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="h-9 bg-[#F2EFE9] rounded-sm animate-pulse" />
                      ))}
                    </div>
                  ) : customOrders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#6B635B]">
                      Заявок на індивідуальний прорахунок поки немає.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F0ECE4]">
                      {customOrders.slice(0, 5).map((req) => (
                        <button
                          key={req.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomId(req.id);
                            setActiveTab('custom');
                          }}
                          className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#191816] truncate tabular-nums">
                              #{req.ticketNumber} · {req.furnitureType}
                            </div>
                            <div className="text-xs text-[#6B635B] truncate tabular-nums">
                              {req.woodSpecies} · {req.widthCm}×{req.depthCm}×{req.heightCm} см
                            </div>
                          </div>
                          <CustomStatusLabel status={req.status} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ORDERS */}
          {activeTab === 'orders' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className={`${selectedOrder ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-4`}>
                <div className="flex flex-col sm:flex-row gap-3 justify-between">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
                    {(
                      [
                        { id: 'all', label: 'Усі' },
                        { id: 'new', label: 'Нові' },
                        { id: 'in_production', label: 'У роботі' },
                        { id: 'ready', label: 'Готові' },
                        { id: 'shipped', label: 'Відправлено' },
                        { id: 'completed', label: 'Виконані' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderStatusFilter(f.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                          orderStatusFilter === f.id
                            ? 'bg-white text-[#191816] shadow-xs'
                            : 'text-[#524C45] hover:text-[#191816]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <label className="relative flex items-center">
                    <Search className="w-4 h-4 text-[#6B635B] absolute left-3 pointer-events-none" aria-hidden="true" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Номер, клієнт, місто..."
                      className="w-full sm:w-60 pl-9 pr-3 py-2 text-xs bg-white border border-[#E4DFD6] rounded-lg focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                </div>

                <div className="bg-white border border-[#E4DFD6] rounded-lg overflow-x-auto">
                  {loading ? (
                    <div className="p-5 space-y-2">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="h-10 bg-[#F2EFE9] rounded-sm animate-pulse" />
                      ))}
                    </div>
                  ) : filteredOrders.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <p className="text-sm font-medium text-[#191816]">Замовлень не знайдено</p>
                      <p className="text-xs text-[#6B635B]">
                        Нові замовлення з кошика сайту одразу зʼявляться тут.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E4DFD6] text-xs font-medium text-[#6B635B]">
                          <th className="py-3 px-4">Номер</th>
                          <th className="py-3 px-4">Клієнт</th>
                          <th className="py-3 px-4">Місто</th>
                          <th className="py-3 px-4">Статус</th>
                          <th className="py-3 px-4 text-right">Сума</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE4] text-sm">
                        {filteredOrders.map((order) => {
                          const isSelected = order.id === selectedOrderId;
                          return (
                            <tr
                              key={order.id}
                              onClick={() => setSelectedOrderId(order.id)}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? 'bg-[#F2F5F3]' : 'hover:bg-[#FAF8F5]'
                              }`}
                            >
                              <td className="py-3 px-4 font-semibold text-[#191816] tabular-nums whitespace-nowrap">
                                #{order.orderNumber}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-[#191816]">{order.customerName}</div>
                                <div className="text-xs text-[#6B635B] tabular-nums">{order.phone}</div>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#524C45]">{order.city}</td>
                              <td className="py-3 px-4">
                                <OrderStatusLabel status={order.status} />
                              </td>
                              <td className="py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                                {formatUAH(order.total)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {selectedOrder && (
                <div className="xl:col-span-5 bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#6B635B]">Деталі замовлення</div>
                      <h3 className="font-display text-xl font-semibold text-[#191816] tabular-nums">
                        #{selectedOrder.orderNumber}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      aria-label="Закрити деталі"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#524C45] hover:bg-[#FAF8F5] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#F0ECE4] py-4">
                    <div>
                      <dt className="text-[#6B635B]">Замовник</dt>
                      <dd className="font-medium text-[#191816] mt-0.5">{selectedOrder.customerName}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6B635B]">Телефон</dt>
                      <dd className="font-medium text-[#191816] mt-0.5 tabular-nums">
                        <a href={`tel:${selectedOrder.phone}`} className="hover:underline">
                          {selectedOrder.phone}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6B635B]">Доставка</dt>
                      <dd className="font-medium text-[#191816] mt-0.5">
                        {selectedOrder.city}
                        {selectedOrder.address ? `, ${selectedOrder.address}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6B635B]">Оплата</dt>
                      <dd className="font-medium text-[#191816] mt-0.5 uppercase">
                        {selectedOrder.paymentMethod}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#6B635B]">Склад замовлення</div>
                    <ul className="space-y-1.5 text-xs">
                      {selectedOrder.items.map((line, idx) => (
                        <li
                          key={`${line.productId}-${line.finishId}-${idx}`}
                          className="flex justify-between gap-2 py-1 border-b border-[#F7F4EE]"
                        >
                          <span className="text-[#191816]">
                            {line.productName} ({line.finishName}) × {line.quantity}
                          </span>
                          <span className="font-medium tabular-nums shrink-0">
                            {formatUAH(line.lineTotal)}
                          </span>
                        </li>
                      ))}
                      <li className="flex justify-between gap-2 pt-1 font-semibold text-sm text-[#191816]">
                        <span>Разом (з доставкою {formatUAH(selectedOrder.deliveryFee)})</span>
                        <span className="tabular-nums">{formatUAH(selectedOrder.total)}</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#F0ECE4]">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#191816]">Статус виконання</span>
                      <select
                        value={selectedOrder.status}
                        disabled={savingId === selectedOrder.id}
                        onChange={(e) =>
                          void handleSaveOrder(
                            selectedOrder,
                            e.target.value as OrderStatusValue,
                            orderNoteDraft
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                      >
                        {Object.entries(ORDER_STATUS_META).map(([val, meta]) => (
                          <option key={val} value={val}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#191816]">Коментар майстерні</span>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={orderNoteDraft}
                        onChange={(e) => setOrderNoteDraft(e.target.value)}
                        placeholder="Дата відправки, номер ТТН або примітка по дошці..."
                        className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                      />
                    </label>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={savingId === selectedOrder.id}
                        onClick={() =>
                          void handleSaveOrder(selectedOrder, selectedOrder.status, orderNoteDraft)
                        }
                        className="px-4 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md cursor-pointer"
                      >
                        Зберегти нотатку
                      </button>

                      {confirmDeleteId === selectedOrder.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={savingId === selectedOrder.id}
                            onClick={() => void handleDeleteOrder(selectedOrder)}
                            className="px-3 py-2 text-xs font-medium text-white bg-[#DC2626] rounded-md cursor-pointer"
                          >
                            Підтвердити видалення
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-2 text-xs text-[#524C45] cursor-pointer"
                          >
                            Скасувати
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedOrder.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Видалити</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CUSTOM COMMISSIONS */}
          {activeTab === 'custom' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className={`${selectedCustom ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-4`}>
                <div className="flex flex-col sm:flex-row gap-3 justify-between">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
                    {(
                      [
                        { id: 'all', label: 'Усі' },
                        { id: 'new', label: 'Нові' },
                        { id: 'quoted', label: 'Оцінені' },
                        { id: 'in_production', label: 'У роботі' },
                        { id: 'completed', label: 'Завершені' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCustomStatusFilter(f.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                          customStatusFilter === f.id
                            ? 'bg-white text-[#191816] shadow-xs'
                            : 'text-[#524C45] hover:text-[#191816]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <label className="relative flex items-center">
                    <Search className="w-4 h-4 text-[#6B635B] absolute left-3 pointer-events-none" aria-hidden="true" />
                    <input
                      type="search"
                      value={customSearch}
                      onChange={(e) => setCustomSearch(e.target.value)}
                      placeholder="Номер, виріб, клієнт..."
                      className="w-full sm:w-60 pl-9 pr-3 py-2 text-xs bg-white border border-[#E4DFD6] rounded-lg focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                </div>

                <div className="bg-white border border-[#E4DFD6] rounded-lg overflow-x-auto">
                  {loading ? (
                    <div className="p-5 space-y-2">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="h-10 bg-[#F2EFE9] rounded-sm animate-pulse" />
                      ))}
                    </div>
                  ) : filteredCustom.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <p className="text-sm font-medium text-[#191816]">Заявок не знайдено</p>
                      <p className="text-xs text-[#6B635B]">
                        Запити з калькулятора індивідуальних замовлень відображатимуться тут.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E4DFD6] text-xs font-medium text-[#6B635B]">
                          <th className="py-3 px-4">Заявка</th>
                          <th className="py-3 px-4">Виріб і порода</th>
                          <th className="py-3 px-4">Габарити</th>
                          <th className="py-3 px-4">Статус</th>
                          <th className="py-3 px-4 text-right">Орієнтир</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE4] text-sm">
                        {filteredCustom.map((item) => {
                          const isSelected = item.id === selectedCustomId;
                          return (
                            <tr
                              key={item.id}
                              onClick={() => setSelectedCustomId(item.id)}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? 'bg-[#F2F5F3]' : 'hover:bg-[#FAF8F5]'
                              }`}
                            >
                              <td className="py-3 px-4">
                                <div className="font-semibold text-[#191816] tabular-nums">
                                  #{item.ticketNumber}
                                </div>
                                <div className="text-xs text-[#6B635B]">{item.contactName}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-[#191816]">{item.furnitureType}</div>
                                <div className="text-xs text-[#6B635B]">{item.woodSpecies}</div>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#524C45] tabular-nums whitespace-nowrap">
                                {item.widthCm} × {item.depthCm} × {item.heightCm} см
                              </td>
                              <td className="py-3 px-4">
                                <CustomStatusLabel status={item.status} />
                              </td>
                              <td className="py-3 px-4 text-right text-xs font-semibold tabular-nums whitespace-nowrap">
                                {formatUAH(item.estimateMin)}–{formatUAH(item.estimateMax)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {selectedCustom && (
                <div className="xl:col-span-5 bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#6B635B]">Індивідуальний проєкт</div>
                      <h3 className="font-display text-xl font-semibold text-[#191816] tabular-nums">
                        #{selectedCustom.ticketNumber}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomId(null)}
                      aria-label="Закрити деталі проєкту"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#524C45] hover:bg-[#FAF8F5] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#F0ECE4] py-4">
                    <div>
                      <dt className="text-[#6B635B]">Клієнт</dt>
                      <dd className="font-medium text-[#191816] mt-0.5">{selectedCustom.contactName}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6B635B]">Контакт</dt>
                      <dd className="font-medium text-[#191816] mt-0.5 tabular-nums">
                        {selectedCustom.contactPhone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6B635B]">Порода дерева</dt>
                      <dd className="font-medium text-[#191816] mt-0.5">{selectedCustom.woodSpecies}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6B635B]">Розміри (Д×Г×В)</dt>
                      <dd className="font-medium text-[#191816] mt-0.5 tabular-nums">
                        {selectedCustom.widthCm} × {selectedCustom.depthCm} × {selectedCustom.heightCm} см
                      </dd>
                    </div>
                  </dl>

                  {selectedCustom.notes && (
                    <div className="space-y-1">
                      <div className="text-xs text-[#6B635B]">Побажання клієнта</div>
                      <p className="text-xs sm:text-sm text-[#191816] bg-[#FAF8F5] p-3 rounded-md border border-[#F0ECE4]">
                        {selectedCustom.notes}
                      </p>
                    </div>
                  )}

                  <div className="space-y-3 pt-2 border-t border-[#F0ECE4]">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#191816]">Статус проєкту</span>
                      <select
                        value={selectedCustom.status}
                        disabled={savingId === selectedCustom.id}
                        onChange={(e) =>
                          void handleSaveCustom(
                            selectedCustom,
                            e.target.value as CustomOrderStatusValue,
                            customNoteDraft
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                      >
                        {Object.entries(CUSTOM_STATUS_META).map(([val, meta]) => (
                          <option key={val} value={val}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#191816]">Внутрішня нотатка</span>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={customNoteDraft}
                        onChange={(e) => setCustomNoteDraft(e.target.value)}
                        placeholder="Точний кошторис, узгоджені креслення, термін..."
                        className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                      />
                    </label>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={savingId === selectedCustom.id}
                        onClick={() =>
                          void handleSaveCustom(selectedCustom, selectedCustom.status, customNoteDraft)
                        }
                        className="px-4 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md cursor-pointer"
                      >
                        Зберегти нотатку
                      </button>

                      {confirmDeleteId === selectedCustom.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={savingId === selectedCustom.id}
                            onClick={() => void handleDeleteCustom(selectedCustom)}
                            className="px-3 py-2 text-xs font-medium text-white bg-[#DC2626] rounded-md cursor-pointer"
                          >
                            Підтвердити
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-2 text-xs text-[#524C45] cursor-pointer"
                          >
                            Скасувати
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedCustom.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Видалити</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: FULL CATALOG MANAGER */}
          {activeTab === 'catalog' && (
            <CatalogManagerTab
              token={adminToken}
              products={catalogProducts}
              defaultProductIds={defaultProductIds}
              onCatalogChanged={(nextProducts) => {
                setCatalogProducts(nextProducts);
                onStorefrontUpdated();
              }}
              onNotify={(msg) => setFeedback(msg)}
              onError={(msg) => setError(msg)}
            />
          )}

          {/* TAB 5: SITE TEXTS (CMS) */}
          {activeTab === 'texts' && (
            <SiteTextsTab
              token={adminToken}
              initialContent={siteContent}
              onContentChanged={(nextContent) => {
                setSiteContent(nextContent);
                onStorefrontUpdated();
              }}
              onNotify={(msg) => setFeedback(msg)}
              onError={(msg) => setError(msg)}
            />
          )}

          {/* TAB 6: TELEGRAM BOT SETTINGS */}
          {activeTab === 'telegram' && (
            <TelegramTab
              token={adminToken}
              initialSettings={telegramSettings}
              onSettingsChanged={(next) => setTelegramSettings(next)}
              onNotify={(msg) => setFeedback(msg)}
              onError={(msg) => setError(msg)}
            />
          )}

          {/* TAB 7: LOGIN & PASSWORD */}
          {activeTab === 'security' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-[#E4DFD6] rounded-lg p-6 space-y-3">
                <h2 className="text-base font-semibold text-[#191816]">Поточний доступ</h2>
                <dl className="space-y-2 text-xs sm:text-sm pt-2 border-t border-[#F0ECE4]">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B635B]">Поточний логін</dt>
                    <dd className="font-semibold text-[#191816]">{adminUsername}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B635B]">Джерело облікових даних</dt>
                    <dd className="font-medium text-[#191816]">
                      {envManaged ? 'Змінні середовища (ENV)' : 'Локальна база (scrypt)'}
                    </dd>
                  </div>
                </dl>
                <p className="text-xs text-[#6B635B] leading-relaxed pt-2">
                  Рекомендуємо після першого входу встановити власний логін та надійний пароль,
                  щоби захистити базу замовлень і контактів клієнтів.
                </p>
              </div>

              <div className="lg:col-span-7 bg-white border border-[#E4DFD6] rounded-lg p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#191816]">
                  Зміна логіну та пароля адміністратора
                </h2>

                {envManaged ? (
                  <p className="text-sm text-[#524C45] bg-[#FAF8F5] border border-[#E4DFD6] rounded-md p-4">
                    Зараз доступ керується змінними середовища <code>ADMIN_USERNAME</code> та{' '}
                    <code>ADMIN_PASSWORD</code>. Щоб змінити їх, оновіть відповідні змінні в
                    налаштуваннях Railway або приберіть їх для керування з цієї форми.
                  </p>
                ) : (
                  <form onSubmit={handleChangeCredentialsSubmit} className="space-y-4">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#191816]">Поточний пароль *</span>
                      <input
                        type="password"
                        required
                        value={currentPass}
                        onChange={(e) => setCurrentPass(e.target.value)}
                        autoComplete="current-password"
                        className="w-full px-3.5 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#191816]">Новий логін *</span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={64}
                        pattern="[a-zA-Z0-9_.\-]+"
                        value={nextUsername}
                        onChange={(e) => setNextUsername(e.target.value)}
                        placeholder="Новий логін (латиниця, цифри)"
                        autoComplete="username"
                        className="w-full px-3.5 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-[#191816]">Новий пароль *</span>
                        <input
                          type="password"
                          required
                          minLength={5}
                          maxLength={128}
                          value={nextPass}
                          onChange={(e) => setNextPass(e.target.value)}
                          autoComplete="new-password"
                          className="w-full px-3.5 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-[#191816]">
                          Підтвердіть новий пароль *
                        </span>
                        <input
                          type="password"
                          required
                          minLength={5}
                          maxLength={128}
                          value={confirmNextPass}
                          onChange={(e) => setConfirmNextPass(e.target.value)}
                          autoComplete="new-password"
                          className="w-full px-3.5 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={savingId === 'credentials'}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md cursor-pointer"
                    >
                      {savingId === 'credentials' ? 'Збереження...' : 'Оновити логін і пароль'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
