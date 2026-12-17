import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import { PRODUCTS, type FurnitureProduct } from '../src/data/furniture.ts';
import { DEFAULT_SITE_CONTENT, type SiteContent } from '../src/data/siteContent.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const defaultDataDir = path.resolve(__dirname, '..', 'data');
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : defaultDataDir;
const uploadsDir = path.join(dataDir, 'uploads');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const dbPath = path.join(dataDir, 'yavir.db');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT NOT NULL,
    address TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    delivery_fee INTEGER NOT NULL,
    total INTEGER NOT NULL,
    item_count INTEGER NOT NULL,
    status TEXT NOT NULL,
    workshop_note TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_orders (
    id TEXT PRIMARY KEY,
    ticket_number TEXT UNIQUE NOT NULL,
    furniture_type TEXT NOT NULL,
    wood_species TEXT NOT NULL,
    width_cm INTEGER NOT NULL,
    depth_cm INTEGER NOT NULL,
    height_cm INTEGER NOT NULL,
    estimate_min INTEGER NOT NULL,
    estimate_max INTEGER NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    contact_name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    status TEXT NOT NULL,
    workshop_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_overrides (
    product_id TEXT PRIMARY KEY,
    in_stock INTEGER NOT NULL,
    lead_time TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS catalog_products (
    id TEXT PRIMARY KEY,
    product_json TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_content (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    content_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS telegram_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    bot_token TEXT NOT NULL DEFAULT '',
    chat_id TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );
`);

export interface StoredAdminCredentials {
  username: string;
  passwordHash: string;
  updatedAt: string;
}

export interface StoredOrderItem {
  productId: string;
  productName: string;
  finishId: string;
  finishName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface StoredOrder {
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
  status: 'new' | 'in_production' | 'ready' | 'shipped' | 'completed' | 'cancelled';
  workshopNote: string;
  items: StoredOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredCustomOrder {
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
  status: 'new' | 'quoted' | 'in_production' | 'completed' | 'cancelled';
  workshopNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredProductOverride {
  productId: string;
  inStock: boolean;
  leadTime: string;
  updatedAt: string;
}

export function getUploadsDir(): string {
  return uploadsDir;
}

export function getAdminCredentials(): StoredAdminCredentials | null {
  const row = db
    .prepare('SELECT username, password_hash, updated_at FROM admin_credentials WHERE id = 1')
    .get() as { username: string; password_hash: string; updated_at: string } | undefined;
  if (!row) return null;
  return {
    username: row.username,
    passwordHash: row.password_hash,
    updatedAt: row.updated_at,
  };
}

export function claimInitialAdminCredentials(username: string, passwordHash: string): boolean {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO admin_credentials (id, username, password_hash, updated_at)
    SELECT 1, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM admin_credentials WHERE id = 1)
  `);
  const res = stmt.run(username, passwordHash, now);
  return Number(res.changes) === 1;
}

export function updateAdminCredentials(username: string, passwordHash: string): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO admin_credentials (id, username, password_hash, updated_at)
    VALUES (1, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      password_hash = excluded.password_hash,
      updated_at = excluded.updated_at
  `).run(username, passwordHash, now);
}

export function insertOrder(order: StoredOrder): void {
  db.prepare(`
    INSERT INTO orders (
      id, order_number, customer_name, phone, city, address, payment_method,
      subtotal, delivery_fee, total, item_count, status, workshop_note,
      items_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    order.id,
    order.orderNumber,
    order.customerName,
    order.phone,
    order.city,
    order.address,
    order.paymentMethod,
    order.subtotal,
    order.deliveryFee,
    order.total,
    order.itemCount,
    order.status,
    order.workshopNote,
    JSON.stringify(order.items),
    order.createdAt,
    order.updatedAt
  );
}

export function listOrders(): StoredOrder[] {
  const rows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    orderNumber: String(r.order_number),
    customerName: String(r.customer_name),
    phone: String(r.phone),
    city: String(r.city),
    address: String(r.address),
    paymentMethod: String(r.payment_method) as StoredOrder['paymentMethod'],
    subtotal: Number(r.subtotal),
    deliveryFee: Number(r.delivery_fee),
    total: Number(r.total),
    itemCount: Number(r.item_count),
    status: String(r.status) as StoredOrder['status'],
    workshopNote: String(r.workshop_note || ''),
    items: JSON.parse(String(r.items_json || '[]')) as StoredOrderItem[],
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getPublicOrderStatus(orderNumber: string) {
  const row = db
    .prepare(
      'SELECT order_number, status, item_count, total, created_at, updated_at FROM orders WHERE order_number = ?'
    )
    .get(orderNumber) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    orderNumber: String(row.order_number),
    status: String(row.status) as StoredOrder['status'],
    itemCount: Number(row.item_count),
    total: Number(row.total),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function updateOrderStatusAndNote(
  id: string,
  status: StoredOrder['status'],
  workshopNote: string
): boolean {
  const now = new Date().toISOString();
  const res = db
    .prepare('UPDATE orders SET status = ?, workshop_note = ?, updated_at = ? WHERE id = ?')
    .run(status, workshopNote, now, id);
  return Number(res.changes) > 0;
}

export function deleteOrderById(id: string): boolean {
  const res = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function insertCustomOrder(req: StoredCustomOrder): void {
  db.prepare(`
    INSERT INTO custom_orders (
      id, ticket_number, furniture_type, wood_species,
      width_cm, depth_cm, height_cm, estimate_min, estimate_max,
      notes, contact_name, contact_phone, status, workshop_note,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.id,
    req.ticketNumber,
    req.furnitureType,
    req.woodSpecies,
    req.widthCm,
    req.depthCm,
    req.heightCm,
    req.estimateMin,
    req.estimateMax,
    req.notes,
    req.contactName,
    req.contactPhone,
    req.status,
    req.workshopNote,
    req.createdAt,
    req.updatedAt
  );
}

export function listCustomOrders(): StoredCustomOrder[] {
  const rows = db
    .prepare('SELECT * FROM custom_orders ORDER BY created_at DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    ticketNumber: String(r.ticket_number),
    furnitureType: String(r.furniture_type),
    woodSpecies: String(r.wood_species),
    widthCm: Number(r.width_cm),
    depthCm: Number(r.depth_cm),
    heightCm: Number(r.height_cm),
    estimateMin: Number(r.estimate_min),
    estimateMax: Number(r.estimate_max),
    notes: String(r.notes || ''),
    contactName: String(r.contact_name),
    contactPhone: String(r.contact_phone),
    status: String(r.status) as StoredCustomOrder['status'],
    workshopNote: String(r.workshop_note || ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function updateCustomOrderStatusAndNote(
  id: string,
  status: StoredCustomOrder['status'],
  workshopNote: string
): boolean {
  const now = new Date().toISOString();
  const res = db
    .prepare('UPDATE custom_orders SET status = ?, workshop_note = ?, updated_at = ? WHERE id = ?')
    .run(status, workshopNote, now, id);
  return Number(res.changes) > 0;
}

export function deleteCustomOrderById(id: string): boolean {
  const res = db.prepare('DELETE FROM custom_orders WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function listProductOverrides(): Record<string, StoredProductOverride> {
  const rows = db.prepare('SELECT * FROM product_overrides').all() as Array<Record<string, unknown>>;
  const result: Record<string, StoredProductOverride> = {};
  for (const r of rows) {
    const id = String(r.product_id);
    result[id] = {
      productId: id,
      inStock: Number(r.in_stock) === 1,
      leadTime: String(r.lead_time),
      updatedAt: String(r.updated_at),
    };
  }
  return result;
}

export function upsertProductOverride(productId: string, inStock: boolean, leadTime: string): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO product_overrides (product_id, in_stock, lead_time, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(product_id) DO UPDATE SET
      in_stock = excluded.in_stock,
      lead_time = excluded.lead_time,
      updated_at = excluded.updated_at
  `).run(productId, inStock ? 1 : 0, leadTime, now);
}

export function deleteProductOverride(productId: string): void {
  db.prepare('DELETE FROM product_overrides WHERE product_id = ?').run(productId);
}

// --- Full Dynamic Product Catalog ---
export function getEffectiveCatalog(): FurnitureProduct[] {
  const overrides = listProductOverrides();
  const rows = db
    .prepare('SELECT id, product_json, deleted, sort_order FROM catalog_products ORDER BY sort_order ASC, updated_at ASC')
    .all() as Array<Record<string, unknown>>;

  const customById = new Map<string, FurnitureProduct>();
  const deletedIds = new Set<string>();

  for (const row of rows) {
    const id = String(row.id);
    if (Number(row.deleted) === 1) {
      deletedIds.add(id);
      continue;
    }
    if (typeof row.product_json === 'string' && row.product_json.trim()) {
      try {
        customById.set(id, JSON.parse(row.product_json) as FurnitureProduct);
      } catch {
        // Ignore malformed row
      }
    }
  }

  const result: FurnitureProduct[] = [];
  const seenIds = new Set<string>();

  for (const base of PRODUCTS) {
    seenIds.add(base.id);
    if (deletedIds.has(base.id)) continue;
    const saved = customById.get(base.id);
    const merged = saved ?? base;
    const legacyOver = overrides[base.id];
    result.push(
      !saved && legacyOver
        ? { ...merged, inStock: legacyOver.inStock, leadTime: legacyOver.leadTime }
        : merged
    );
  }

  for (const [id, prod] of customById.entries()) {
    if (!seenIds.has(id) && !deletedIds.has(id)) {
      result.push(prod);
    }
  }

  return result;
}

export function upsertCatalogProduct(product: FurnitureProduct): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO catalog_products (id, product_json, deleted, sort_order, updated_at)
    VALUES (?, ?, 0, 100, ?)
    ON CONFLICT(id) DO UPDATE SET
      product_json = excluded.product_json,
      deleted = 0,
      updated_at = excluded.updated_at
  `).run(product.id, JSON.stringify(product), now);
  // Keep legacy overrides synchronized if someone edited stock/leadTime
  deleteProductOverride(product.id);
}

export function deleteCatalogProduct(id: string): void {
  const isBase = PRODUCTS.some((p) => p.id === id);
  if (isBase) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO catalog_products (id, product_json, deleted, sort_order, updated_at)
      VALUES (?, NULL, 1, 0, ?)
      ON CONFLICT(id) DO UPDATE SET
        deleted = 1,
        updated_at = excluded.updated_at
    `).run(id, now);
  } else {
    db.prepare('DELETE FROM catalog_products WHERE id = ?').run(id);
  }
  deleteProductOverride(id);
}

export function restoreAllBaseCatalogProducts(): void {
  db.prepare('DELETE FROM catalog_products WHERE deleted = 1').run();
}

export function resetCatalogProductToDefault(id: string): boolean {
  const isBase = PRODUCTS.some((p) => p.id === id);
  if (!isBase) return false;
  db.prepare('DELETE FROM catalog_products WHERE id = ?').run(id);
  deleteProductOverride(id);
  return true;
}

// --- Editable Site Texts & Settings (CMS) ---
export function getEffectiveSiteContent(): SiteContent {
  const row = db
    .prepare('SELECT content_json FROM site_content WHERE id = 1')
    .get() as { content_json?: string } | undefined;

  if (!row?.content_json) {
    return DEFAULT_SITE_CONTENT;
  }

  try {
    const parsed = JSON.parse(row.content_json) as Partial<SiteContent>;
    return {
      ...DEFAULT_SITE_CONTENT,
      ...parsed,
      facts:
        Array.isArray(parsed.facts) && parsed.facts.length > 0
          ? parsed.facts
          : DEFAULT_SITE_CONTENT.facts,
      craftSteps:
        Array.isArray(parsed.craftSteps) && parsed.craftSteps.length > 0
          ? parsed.craftSteps
          : DEFAULT_SITE_CONTENT.craftSteps,
    };
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

export function saveSiteContent(content: SiteContent): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO site_content (id, content_json, updated_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      content_json = excluded.content_json,
      updated_at = excluded.updated_at
  `).run(JSON.stringify(content), now);
}

export function resetSiteContent(): void {
  db.prepare('DELETE FROM site_content WHERE id = 1').run();
}

// --- Telegram Bot Settings ---
export interface StoredTelegramSettings {
  botToken: string;
  chatId: string;
  enabled: boolean;
  updatedAt: string | null;
}

export function getTelegramSettings(): StoredTelegramSettings | null {
  const row = db
    .prepare('SELECT bot_token, chat_id, enabled, updated_at FROM telegram_settings WHERE id = 1')
    .get() as
    | { bot_token?: string; chat_id?: string; enabled?: number; updated_at?: string }
    | undefined;
  if (!row) return null;
  return {
    botToken: String(row.bot_token || ''),
    chatId: String(row.chat_id || ''),
    enabled: Number(row.enabled) === 1,
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

export function saveTelegramSettings(botToken: string, chatId: string, enabled: boolean): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO telegram_settings (id, bot_token, chat_id, enabled, updated_at)
    VALUES (1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      bot_token = excluded.bot_token,
      chat_id = excluded.chat_id,
      enabled = excluded.enabled,
      updated_at = excluded.updated_at
  `).run(botToken, chatId, enabled ? 1 : 0, now);
}

export function clearTelegramSettings(): void {
  db.prepare('DELETE FROM telegram_settings WHERE id = 1').run();
}

