import { PRODUCTS, type CartItem, type FurnitureProduct } from './data/furniture';
import { DEFAULT_SITE_CONTENT, type SiteContent } from './data/siteContent';

export type OrderStatusValue =
  | 'new'
  | 'in_production'
  | 'ready'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export type CustomOrderStatusValue =
  | 'new'
  | 'quoted'
  | 'in_production'
  | 'completed'
  | 'cancelled';

export interface ProductOverrideRecord {
  productId: string;
  inStock: boolean;
  basePrice: number;
  leadTime: string;
}

export interface BackendOrderItem {
  productId: string;
  productName: string;
  finishId: string;
  finishName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface BackendOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  paymentMethod: 'cod' | 'iban' | 'prepay';
  subtotal: number;
  deliveryFee: number;
  total: number;
  itemCount: number;
  status: OrderStatusValue;
  workshopNote: string;
  items: BackendOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface BackendCustomOrder {
  id: string;
  ticketNumber: string;
  furnitureType: string;
  woodSpecies: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  estimateMin: number;
  estimateMax: number;
  notes: string;
  contactName: string;
  contactPhone: string;
  status: CustomOrderStatusValue;
  workshopNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicOrderStatusResponse {
  orderNumber: string;
  status: OrderStatusValue;
  itemCount: number;
  total: number;
}

export interface CatalogAndContentResponse {
  products: FurnitureProduct[];
  overrides: Record<string, ProductOverrideRecord>;
  siteContent: SiteContent;
}

async function parseJsonOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || fallbackMsg);
  }
  return data as T;
}

export async function fetchCatalogAndSiteContent(): Promise<CatalogAndContentResponse> {
  try {
    const res = await fetch('/api/catalog');
    if (!res.ok) {
      return { products: PRODUCTS, overrides: {}, siteContent: DEFAULT_SITE_CONTENT };
    }
    const data = (await res.json()) as {
      products?: FurnitureProduct[];
      overrides?: Record<string, { productId: string; inStock: boolean; leadTime: string }>;
      siteContent?: SiteContent;
    };
    const outOverrides: Record<string, ProductOverrideRecord> = {};
    if (data.overrides) {
      for (const [id, over] of Object.entries(data.overrides)) {
        outOverrides[id] = {
          productId: id,
          inStock: Boolean(over.inStock),
          basePrice: 0,
          leadTime: over.leadTime,
        };
      }
    }
    return {
      products: Array.isArray(data.products) ? data.products : PRODUCTS,
      overrides: outOverrides,
      siteContent: data.siteContent
        ? { ...DEFAULT_SITE_CONTENT, ...data.siteContent }
        : DEFAULT_SITE_CONTENT,
    };
  } catch {
    return { products: PRODUCTS, overrides: {}, siteContent: DEFAULT_SITE_CONTENT };
  }
}

export async function createOrder(params: {
  items: CartItem[];
  customerName: string;
  phone: string;
  city: string;
  address: string;
  paymentMethod: 'cod' | 'iban' | 'prepay';
}): Promise<{
  orderNumber: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  itemCount: number;
}> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: params.items.map((i) => ({
        productId: i.product.id,
        finishId: i.finish.id,
        quantity: i.quantity,
      })),
      customerName: params.customerName,
      phone: params.phone,
      city: params.city,
      address: params.address,
      paymentMethod: params.paymentMethod,
    }),
  });

  return parseJsonOrThrow<{
    orderNumber: string;
    subtotal: number;
    deliveryFee: number;
    total: number;
    itemCount: number;
  }>(res, 'Не вдалося оформити замовлення.');
}

export async function createCustomOrder(params: {
  typeId: string;
  woodId: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  notes: string;
  contactName: string;
  contactPhone: string;
}): Promise<{
  ticketNumber: string;
  estimateMin: number;
  estimateMax: number;
  furnitureType: string;
  woodSpecies: string;
}> {
  const res = await fetch('/api/custom-orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  return parseJsonOrThrow<{
    ticketNumber: string;
    estimateMin: number;
    estimateMax: number;
    furnitureType: string;
    woodSpecies: string;
  }>(res, 'Не вдалося зберегти заявку.');
}

export async function trackOrderStatus(rawNumber: string): Promise<PublicOrderStatusResponse | null> {
  const normalized = rawNumber.trim().toUpperCase().replace(/^#/, '');
  if (!/^YV-[0-9]{4,8}$/.test(normalized)) {
    throw new Error('Введіть номер у форматі YV-123456.');
  }

  const res = await fetch(`/api/orders/status/${encodeURIComponent(normalized)}`);
  if (res.ok) {
    return (await res.json()) as PublicOrderStatusResponse;
  }
  if (res.status === 404) {
    return null;
  }
  return parseJsonOrThrow<PublicOrderStatusResponse>(res, 'Помилка пошуку замовлення.');
}

// --- Admin Auth & Protected Endpoints ---
export async function getAdminAuthStatus(): Promise<{
  needsSetup: boolean;
  envManaged: boolean;
}> {
  const res = await fetch('/api/admin/auth-status');
  return parseJsonOrThrow(res, 'Не вдалося перевірити стан доступу.');
}

export async function setupFirstAdmin(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonOrThrow(res, 'Не вдалося налаштувати адміністратора.');
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonOrThrow(res, 'Невірний логін або пароль.');
}

export async function getAdminMe(
  token: string
): Promise<{ username: string; envManaged: boolean }> {
  const res = await fetch('/api/admin/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow(res, 'Сесія завершилась.');
}

export async function changeAdminCredentials(
  token: string,
  currentPassword: string,
  newUsername: string,
  newPassword: string
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/admin/credentials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newUsername, newPassword }),
  });
  return parseJsonOrThrow(res, 'Не вдалося змінити логін та пароль.');
}

export async function apiAdminGetOrders(token: string): Promise<BackendOrder[]> {
  const res = await fetch('/api/admin/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ orders: BackendOrder[] }>(
    res,
    'Не вдалося завантажити замовлення.'
  );
  return data.orders;
}

export async function apiAdminUpdateOrder(
  token: string,
  id: string,
  status: OrderStatusValue,
  workshopNote: string
): Promise<void> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status, workshopNote }),
  });
  await parseJsonOrThrow(res, 'Не вдалося оновити замовлення.');
}

export async function apiAdminDeleteOrder(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow(res, 'Не вдалося видалити замовлення.');
}

export async function apiAdminGetCustomOrders(token: string): Promise<BackendCustomOrder[]> {
  const res = await fetch('/api/admin/custom-orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ customOrders: BackendCustomOrder[] }>(
    res,
    'Не вдалося завантажити індивідуальні заявки.'
  );
  return data.customOrders;
}

export async function apiAdminUpdateCustomOrder(
  token: string,
  id: string,
  status: CustomOrderStatusValue,
  workshopNote: string
): Promise<void> {
  const res = await fetch(`/api/admin/custom-orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status, workshopNote }),
  });
  await parseJsonOrThrow(res, 'Не вдалося оновити заявку.');
}

export async function apiAdminDeleteCustomOrder(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/custom-orders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow(res, 'Не вдалося видалити заявку.');
}

// --- Image Upload ---
function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл зображення.'));
    reader.readAsDataURL(file);
  });
}

export async function apiAdminUploadImage(token: string, file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Максимальний розмір фото — 5 МБ.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl }),
  });
  const data = await parseJsonOrThrow<{ url: string }>(res, 'Не вдалося завантажити фото.');
  return data.url;
}

// --- Full Catalog CRUD ---
export async function apiAdminGetCatalog(
  token: string
): Promise<{ products: FurnitureProduct[]; defaultProductIds: string[] }> {
  const res = await fetch('/api/admin/catalog', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow(res, 'Не вдалося завантажити каталог.');
}

export async function apiAdminCreateProduct(
  token: string,
  payload: Omit<FurnitureProduct, 'id'>
): Promise<FurnitureProduct> {
  const res = await fetch('/api/admin/catalog', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ product: FurnitureProduct }>(
    res,
    'Не вдалося додати виріб.'
  );
  return data.product;
}

export async function apiAdminUpdateProduct(
  token: string,
  id: string,
  payload: Omit<FurnitureProduct, 'id'>
): Promise<FurnitureProduct> {
  const res = await fetch(`/api/admin/catalog/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ product: FurnitureProduct }>(
    res,
    'Не вдалося оновити виріб.'
  );
  return data.product;
}

export async function apiAdminDeleteProduct(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/catalog/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow(res, 'Не вдалося видалити виріб.');
}

export async function apiAdminResetProductToDefault(
  token: string,
  id: string
): Promise<FurnitureProduct[]> {
  const res = await fetch(`/api/admin/catalog/${encodeURIComponent(id)}/reset`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ products: FurnitureProduct[] }>(
    res,
    'Не вдалося відновити виріб.'
  );
  return data.products;
}

export async function apiAdminRestoreAllProducts(token: string): Promise<FurnitureProduct[]> {
  const res = await fetch('/api/admin/catalog/restore-all', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ products: FurnitureProduct[] }>(
    res,
    'Не вдалося відновити базові моделі.'
  );
  return data.products;
}

// --- Site Texts & Settings (CMS) ---
export async function apiAdminGetSiteContent(token: string): Promise<SiteContent> {
  const res = await fetch('/api/admin/site-content', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ siteContent: SiteContent }>(
    res,
    'Не вдалося завантажити тексти сайту.'
  );
  return data.siteContent;
}

export async function apiAdminSaveSiteContent(
  token: string,
  siteContent: SiteContent
): Promise<SiteContent> {
  const res = await fetch('/api/admin/site-content', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(siteContent),
  });
  const data = await parseJsonOrThrow<{ siteContent: SiteContent }>(
    res,
    'Не вдалося зберегти тексти сайту.'
  );
  return data.siteContent;
}

export async function apiAdminResetSiteContent(token: string): Promise<SiteContent> {
  const res = await fetch('/api/admin/site-content/reset', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ siteContent: SiteContent }>(
    res,
    'Не вдалося скинути тексти сайту.'
  );
  return data.siteContent;
}

// --- Telegram Bot Settings ---
export interface TelegramSettingsResponse {
  enabled: boolean;
  hasBotToken: boolean;
  botTokenMasked: string;
  chatId: string;
  source: 'db' | 'env' | 'none';
  updatedAt: string | null;
}

export async function apiAdminGetTelegramSettings(
  token: string
): Promise<TelegramSettingsResponse> {
  const res = await fetch('/api/admin/telegram', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow<TelegramSettingsResponse>(
    res,
    'Не вдалося завантажити налаштування Telegram-бота.'
  );
}

export async function apiAdminSaveTelegramSettings(
  token: string,
  payload: { botToken?: string; chatId: string; enabled: boolean }
): Promise<TelegramSettingsResponse> {
  const res = await fetch('/api/admin/telegram', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<TelegramSettingsResponse>(
    res,
    'Не вдалося зберегти налаштування Telegram-бота.'
  );
}

export async function apiAdminClearTelegramSettings(
  token: string
): Promise<TelegramSettingsResponse> {
  const res = await fetch('/api/admin/telegram', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow<TelegramSettingsResponse>(
    res,
    'Не вдалося очистити налаштування Telegram-бота.'
  );
}

export async function apiAdminTestTelegramSettings(
  token: string,
  payload?: { botToken?: string; chatId?: string }
): Promise<void> {
  const res = await fetch('/api/admin/telegram/test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload ?? {}),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res, 'Не вдалося надіслати тестове повідомлення.');
}

