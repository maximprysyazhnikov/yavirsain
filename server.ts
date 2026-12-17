import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  PRODUCTS,
  WOOD_SPECIES,
  type FurnitureProduct,
  type WoodFinishOption,
} from './src/data/furniture.ts';
import { DEFAULT_SITE_CONTENT, type SiteContent } from './src/data/siteContent.ts';
import {
  checkLoginRateLimit,
  handleBootstrapAdmin,
  handleChangeAdminCredentials,
  hasEnvAdminCredentials,
  isAdminSetupNeeded,
  issueAdminToken,
  requireAdminAuth,
  resetLoginRateLimit,
  verifyAdminLogin,
  type AdminRequest,
} from './server/auth.ts';
import {
  clearTelegramSettings,
  deleteCatalogProduct,
  deleteCustomOrderById,
  deleteOrderById,
  deleteProductOverride,
  getEffectiveCatalog,
  getEffectiveSiteContent,
  getPublicOrderStatus,
  getTelegramSettings,
  getUploadsDir,
  insertCustomOrder,
  insertOrder,
  listCustomOrders,
  listOrders,
  listProductOverrides,
  resetCatalogProductToDefault,
  resetSiteContent,
  restoreAllBaseCatalogProducts,
  saveSiteContent,
  saveTelegramSettings,
  updateCustomOrderStatusAndNote,
  updateOrderStatusAndNote,
  upsertCatalogProduct,
  upsertProductOverride,
  type StoredCustomOrder,
  type StoredOrder,
  type StoredOrderItem,
} from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CUSTOM_FURNITURE_TYPES = [
  { id: 'dining-table', label: 'Обідній або робочий стіл', baseEstimate: 36000 },
  { id: 'credenza', label: 'Комод, тумба під ТВ або стелаж', baseEstimate: 42000 },
  { id: 'bed', label: 'Ліжко з масиву', baseEstimate: 39000 },
  { id: 'bench-chair', label: 'Лава, стільці або крісла', baseEstimate: 18000 },
];

const CUSTOM_WOOD_FACTORS = [
  { id: 'oak', label: 'Дуб карпатський', factor: 1 },
  { id: 'ash', label: 'Ясен світлий', factor: 0.92 },
  { id: 'cherry', label: 'Черешня європейська', factor: 1.05 },
  { id: 'walnut', label: 'Американський горіх', factor: 1.24 },
];

const VALID_ORDER_STATUSES: ReadonlyArray<StoredOrder['status']> = [
  'new',
  'in_production',
  'ready',
  'shipped',
  'completed',
  'cancelled',
];

const VALID_CUSTOM_STATUSES: ReadonlyArray<StoredCustomOrder['status']> = [
  'new',
  'quoted',
  'in_production',
  'completed',
  'cancelled',
];

const CATEGORY_LABELS: Record<FurnitureProduct['category'], string> = {
  tables: 'Столи та тумби',
  seating: 'Крісла та лави',
  storage: 'Комоди',
};

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateAndSanitizeProduct(
  raw: unknown,
  fixedId?: string
): { product: FurnitureProduct } | { error: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Некоректні дані товару.' };
  }
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name.trim() : '';
  const category =
    r.category === 'tables' || r.category === 'seating' || r.category === 'storage'
      ? r.category
      : null;
  const categoryLabelRaw = typeof r.categoryLabel === 'string' ? r.categoryLabel.trim() : '';
  const basePrice = Number(r.basePrice);
  const dimensions = typeof r.dimensions === 'string' ? r.dimensions.trim() : '';
  const defaultWood = typeof r.defaultWood === 'string' ? r.defaultWood.trim() : '';
  const joinery = typeof r.joinery === 'string' ? r.joinery.trim() : '';
  const finishType = typeof r.finishType === 'string' ? r.finishType.trim() : '';
  const inStock = Boolean(r.inStock);
  const leadTime = typeof r.leadTime === 'string' ? r.leadTime.trim() : '';
  const shortNote = typeof r.shortNote === 'string' ? r.shortNote.trim() : '';
  const description = typeof r.description === 'string' ? r.description.trim() : '';
  const image = typeof r.image === 'string' ? r.image.trim() : '';

  if (
    name.length < 2 ||
    name.length > 120 ||
    !category ||
    !Number.isFinite(basePrice) ||
    basePrice < 100 ||
    basePrice > 5000000 ||
    dimensions.length < 2 ||
    dimensions.length > 100 ||
    defaultWood.length < 2 ||
    defaultWood.length > 100 ||
    leadTime.length < 2 ||
    leadTime.length > 120 ||
    shortNote.length > 240 ||
    description.length < 5 ||
    description.length > 2000 ||
    !isSafeImageUrl(image)
  ) {
    return {
      error:
        'Перевірте назву, категорію, ціну (від 100 ₴), габарити, породу, опис та посилання на фото.',
    };
  }

  const rawFinishes = Array.isArray(r.finishes) ? r.finishes : [];
  const finishes: WoodFinishOption[] = [];
  for (let i = 0; i < rawFinishes.length && i < 12; i++) {
    const f = rawFinishes[i] as Record<string, unknown> | null;
    if (!f || typeof f !== 'object') continue;
    const fName = typeof f.name === 'string' ? f.name.trim() : '';
    const swatchHex =
      typeof f.swatchHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(f.swatchHex.trim())
        ? f.swatchHex.trim()
        : '#B68D5E';
    const priceDelta = Number(f.priceDelta);
    const fLeadTime =
      typeof f.leadTime === 'string' && f.leadTime.trim().length >= 2
        ? f.leadTime.trim().slice(0, 100)
        : leadTime;
    if (fName.length >= 2 && fName.length <= 80 && Number.isFinite(priceDelta)) {
      const fIdRaw =
        typeof f.id === 'string' && /^[a-zA-Z0-9_-]{2,40}$/.test(f.id.trim())
          ? f.id.trim()
          : `finish-${i + 1}-${crypto.randomBytes(2).toString('hex')}`;
      finishes.push({
        id: fIdRaw,
        name: fName,
        swatchHex,
        priceDelta: Math.round(priceDelta),
        leadTime: fLeadTime,
      });
    }
  }

  if (finishes.length === 0) {
    finishes.push({
      id: 'default-finish',
      name: defaultWood,
      swatchHex: '#B68D5E',
      priceDelta: 0,
      leadTime,
    });
  }

  const productId =
    fixedId ||
    `item-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;

  return {
    product: {
      id: productId,
      name,
      category,
      categoryLabel: categoryLabelRaw.slice(0, 40) || CATEGORY_LABELS[category],
      basePrice: Math.round(basePrice),
      dimensions,
      defaultWood,
      joinery: joinery.slice(0, 140) || 'Столярне зʼєднання шип-паз',
      finishType: finishType.slice(0, 140) || 'Матова олія-віск',
      inStock,
      leadTime,
      shortNote: shortNote || description.slice(0, 120),
      description,
      image,
      finishes,
    },
  };
}

function cleanStr(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function validateAndSanitizeSiteContent(raw: unknown): { content: SiteContent } | { error: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Некоректні дані контенту.' };
  }
  const r = raw as Record<string, unknown>;
  const current = getEffectiveSiteContent();

  const heroImageCandidate =
    typeof r.heroImage === 'string' && r.heroImage.trim()
      ? r.heroImage.trim()
      : current.heroImage;
  if (!isSafeImageUrl(heroImageCandidate)) {
    return { error: 'Некоректне посилання на головне зображення.' };
  }

  const thresholdNum = Number(r.freeDeliveryThreshold ?? current.freeDeliveryThreshold);
  const feeNum = Number(r.deliveryFee ?? current.deliveryFee);
  if (
    !Number.isFinite(thresholdNum) ||
    thresholdNum < 0 ||
    thresholdNum > 10000000 ||
    !Number.isFinite(feeNum) ||
    feeNum < 0 ||
    feeNum > 500000
  ) {
    return { error: 'Перевірте поріг та вартість доставки.' };
  }

  const rawFacts = Array.isArray(r.facts) ? r.facts.slice(0, 4) : current.facts;
  const facts = DEFAULT_SITE_CONTENT.facts.map((def, idx) => {
    const item = rawFacts[idx] as Record<string, unknown> | undefined;
    return {
      metric: cleanStr(item?.metric, def.metric, 50),
      label: cleanStr(item?.label, def.label, 140),
    };
  });

  const rawSteps = Array.isArray(r.craftSteps) ? r.craftSteps.slice(0, 3) : current.craftSteps;
  const craftSteps = DEFAULT_SITE_CONTENT.craftSteps.map((def, idx) => {
    const item = rawSteps[idx] as Record<string, unknown> | undefined;
    return {
      number: cleanStr(item?.number, def.number, 10),
      title: cleanStr(item?.title, def.title, 100),
      description: cleanStr(item?.description, def.description, 400),
    };
  });

  const content: SiteContent = {
    brandName: cleanStr(r.brandName, current.brandName, 50),
    brandSubtitle: cleanStr(r.brandSubtitle, current.brandSubtitle, 100),
    navCollection: cleanStr(r.navCollection, current.navCollection, 40),
    navCraft: cleanStr(r.navCraft, current.navCraft, 40),
    navMaterials: cleanStr(r.navMaterials, current.navMaterials, 40),
    navCustomOrder: cleanStr(r.navCustomOrder, current.navCustomOrder, 40),
    cartButtonLabel: cleanStr(r.cartButtonLabel, current.cartButtonLabel, 40),

    heroEyebrow: cleanStr(r.heroEyebrow, current.heroEyebrow, 100),
    heroTitle: cleanStr(r.heroTitle, current.heroTitle, 200),
    heroSubtitle: cleanStr(r.heroSubtitle, current.heroSubtitle, 400),
    heroPrimaryCta: cleanStr(r.heroPrimaryCta, current.heroPrimaryCta, 60),
    heroSecondaryCta: cleanStr(r.heroSecondaryCta, current.heroSecondaryCta, 60),
    heroImage: heroImageCandidate,

    facts,

    collectionEyebrow: cleanStr(r.collectionEyebrow, current.collectionEyebrow, 80),
    collectionTitle: cleanStr(r.collectionTitle, current.collectionTitle, 160),
    bespokeCardEyebrow: cleanStr(r.bespokeCardEyebrow, current.bespokeCardEyebrow, 80),
    bespokeCardBadge: cleanStr(r.bespokeCardBadge, current.bespokeCardBadge, 80),
    bespokeCardTitle: cleanStr(r.bespokeCardTitle, current.bespokeCardTitle, 120),
    bespokeCardDescription: cleanStr(r.bespokeCardDescription, current.bespokeCardDescription, 300),
    bespokeCardFootnote: cleanStr(r.bespokeCardFootnote, current.bespokeCardFootnote, 80),
    bespokeCardCta: cleanStr(r.bespokeCardCta, current.bespokeCardCta, 60),

    craftEyebrow: cleanStr(r.craftEyebrow, current.craftEyebrow, 100),
    craftTitle: cleanStr(r.craftTitle, current.craftTitle, 200),
    craftSubtitle: cleanStr(r.craftSubtitle, current.craftSubtitle, 400),
    craftSteps,

    testimonialQuote: cleanStr(r.testimonialQuote, current.testimonialQuote, 600),
    testimonialAuthor: cleanStr(r.testimonialAuthor, current.testimonialAuthor, 120),
    testimonialRole: cleanStr(r.testimonialRole, current.testimonialRole, 120),
    testimonialPiece: cleanStr(r.testimonialPiece, current.testimonialPiece, 140),

    materialsEyebrow: cleanStr(r.materialsEyebrow, current.materialsEyebrow, 80),
    materialsTitle: cleanStr(r.materialsTitle, current.materialsTitle, 160),

    customEyebrow: cleanStr(r.customEyebrow, current.customEyebrow, 80),
    customTitle: cleanStr(r.customTitle, current.customTitle, 180),
    customSubtitle: cleanStr(r.customSubtitle, current.customSubtitle, 400),
    customEstimateNote: cleanStr(r.customEstimateNote, current.customEstimateNote, 80),
    customSubmitLabel: cleanStr(r.customSubmitLabel, current.customSubmitLabel, 80),

    freeDeliveryThreshold: Math.round(thresholdNum),
    deliveryFee: Math.round(feeNum),
    warrantyNote: cleanStr(r.warrantyNote, current.warrantyNote, 120),

    footerAddress: cleanStr(r.footerAddress, current.footerAddress, 240),
    footerTrackLabel: cleanStr(r.footerTrackLabel, current.footerTrackLabel, 60),
    footerAdminLabel: cleanStr(r.footerAdminLabel, current.footerAdminLabel, 60),
  };

  return { content };
}

function verifyOrderItems(rawItems: unknown): {
  items: StoredOrderItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
} | { error: string; status: number } {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 30) {
    return {
      error: 'Кошик порожній або перевищує допустиму кількість позицій.',
      status: 400,
    };
  }

  const catalog = getEffectiveCatalog();
  const siteContent = getEffectiveSiteContent();
  const verifiedItems: StoredOrderItem[] = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const raw of rawItems) {
    if (
      !raw ||
      typeof raw !== 'object' ||
      typeof (raw as Record<string, unknown>).productId !== 'string' ||
      typeof (raw as Record<string, unknown>).finishId !== 'string' ||
      typeof (raw as Record<string, unknown>).quantity !== 'number' ||
      !Number.isInteger((raw as Record<string, unknown>).quantity) ||
      Number((raw as Record<string, unknown>).quantity) < 1 ||
      Number((raw as Record<string, unknown>).quantity) > 50
    ) {
      return { error: 'Некоректний формат позиції замовлення.', status: 400 };
    }

    const r = raw as { productId: string; finishId: string; quantity: number };
    const product = catalog.find((p) => p.id === r.productId);
    if (!product) {
      return { error: `Виріб ${r.productId} не знайдено в каталозі.`, status: 404 };
    }

    const finish = product.finishes.find((f) => f.id === r.finishId);
    if (!finish) {
      return {
        error: `Оздоблення ${r.finishId} недоступне для ${product.name}.`,
        status: 404,
      };
    }

    const unitPrice = product.basePrice + finish.priceDelta;
    const lineTotal = unitPrice * r.quantity;
    subtotal += lineTotal;
    itemCount += r.quantity;

    verifiedItems.push({
      productId: product.id,
      productName: product.name,
      finishId: finish.id,
      finishName: finish.name,
      unitPrice,
      quantity: r.quantity,
      lineTotal,
    });
  }

  const deliveryFee =
    subtotal >= siteContent.freeDeliveryThreshold ? 0 : siteContent.deliveryFee;
  const total = subtotal + deliveryFee;

  return { items: verifiedItems, itemCount, subtotal, deliveryFee, total };
}

const TELEGRAM_TOKEN_REGEX = /^[0-9]{5,16}:[A-Za-z0-9_-]{20,100}$/;
const TELEGRAM_CHAT_ID_REGEX = /^(?:-?[0-9]{4,20}|@[a-zA-Z0-9_]{5,64})$/;

function maskTelegramToken(token: string): string {
  const trimmed = token.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 12) return '••••••••';
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}

function getEffectiveTelegramConfig(): {
  botToken: string;
  chatId: string;
  enabled: boolean;
  source: 'db' | 'env' | 'none';
  updatedAt: string | null;
} {
  const stored = getTelegramSettings();
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const envChatId = process.env.TELEGRAM_CHAT_ID?.trim() || '';

  if (stored) {
    const botToken = stored.botToken || envToken;
    const chatId = stored.chatId || envChatId;
    const hasBoth = Boolean(botToken && chatId);
    const source: 'db' | 'env' | 'none' =
      stored.botToken || stored.chatId ? 'db' : hasBoth ? 'env' : 'none';
    return {
      botToken,
      chatId,
      enabled: stored.enabled,
      source,
      updatedAt: stored.updatedAt,
    };
  }

  const hasEnv = Boolean(envToken && envChatId);
  return {
    botToken: envToken,
    chatId: envChatId,
    enabled: hasEnv,
    source: hasEnv ? 'env' : 'none',
    updatedAt: null,
  };
}

async function sendTelegramMessageDirect(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!TELEGRAM_TOKEN_REGEX.test(botToken) || !TELEGRAM_CHAT_ID_REGEX.test(chatId)) {
    return { ok: false, error: 'Некоректний формат токена або Chat ID.' };
  }

  try {
    const tgResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    const payload = (await tgResponse.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };
    if (!tgResponse.ok || !payload.ok) {
      return {
        ok: false,
        error: payload.description || `Помилка Telegram API (${tgResponse.status})`,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Не вдалося зʼєднатися із сервером Telegram.' };
  }
}

async function sendTelegramWorkshopNotification(
  kind: 'order' | 'custom',
  referenceNumber: string,
  summary: string
): Promise<boolean> {
  const cfg = getEffectiveTelegramConfig();
  if (!cfg.enabled || !cfg.botToken || !cfg.chatId) return false;

  const prefix =
    kind === 'order'
      ? `Нове замовлення #${referenceNumber}`
      : `Індивідуальний прорахунок #${referenceNumber}`;
  const text = `${prefix}\n\n${summary}`;
  const result = await sendTelegramMessageDirect(cfg.botToken, cfg.chatId, text);
  return result.ok;
}

function detectImageExtension(buf: Buffer, declaredMime: string): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  if (
    (declaredMime === 'image/jpeg' || declaredMime === 'image/jpg') &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return 'jpg';
  }
  if (
    declaredMime === 'image/png' &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'png';
  }
  if (
    declaredMime === 'image/webp' &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);

  // Higher JSON limit only for authenticated image upload endpoint
  app.post(
    '/api/admin/upload',
    requireAdminAuth,
    express.json({ limit: '8mb' }),
    (req, res) => {
      const { dataUrl } = req.body ?? {};
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Передайте зображення у форматі JPG, PNG або WebP.' });
        return;
      }

      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        dataUrl.trim()
      );
      if (!match) {
        res.status(400).json({ error: 'Дозволені лише зображення JPG, PNG або WebP.' });
        return;
      }

      const mime = match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Розмір файлу має бути до 5 МБ.' });
        return;
      }

      const ext = detectImageExtension(buffer, mime);
      if (!ext) {
        res.status(400).json({ error: 'Файл не є коректним JPG, PNG або WebP зображенням.' });
        return;
      }

      const fileName = `img_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const targetPath = path.join(getUploadsDir(), fileName);
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/uploads/${fileName}` });
    }
  );

  // Standard compact JSON body parser for all other API routes
  app.use(express.json({ limit: '128kb' }));

  // Serve uploaded workshop images safely
  app.get('/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const fullPath = path.join(getUploadsDir(), filename);
    if (!fs.existsSync(fullPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.sendFile(fullPath);
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'yavir-woodcraft-backend',
      timestamp: new Date().toISOString(),
    });
  });

  // Authoritative catalog + site texts merged with server DB
  app.get('/api/catalog', (_req, res) => {
    const products = getEffectiveCatalog();
    const siteContent = getEffectiveSiteContent();
    const overrides = listProductOverrides();
    res.json({
      products,
      overrides,
      woodSpecies: WOOD_SPECIES,
      freeDeliveryThreshold: siteContent.freeDeliveryThreshold,
      deliveryFee: siteContent.deliveryFee,
      siteContent,
    });
  });

  // Order pricing preview
  app.post('/api/pricing/order', (req, res) => {
    const result = verifyOrderItems(req.body?.items);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // Create order (server-authoritative totals + SQLite persistence)
  app.post('/api/orders', (req, res) => {
    const { items, customerName, phone, city, address, paymentMethod } = req.body ?? {};

    if (
      typeof customerName !== 'string' ||
      customerName.trim().length < 2 ||
      customerName.trim().length > 120 ||
      typeof phone !== 'string' ||
      phone.trim().length < 7 ||
      phone.trim().length > 32 ||
      typeof city !== 'string' ||
      city.trim().length < 2 ||
      city.trim().length > 100 ||
      (address !== undefined && (typeof address !== 'string' || address.trim().length > 200)) ||
      (paymentMethod !== 'cod' && paymentMethod !== 'iban' && paymentMethod !== 'prepay')
    ) {
      res.status(400).json({ error: 'Перевірте коректність контактних даних та адреси доставки.' });
      return;
    }

    const pricing = verifyOrderItems(items);
    if ('error' in pricing) {
      res.status(pricing.status).json({ error: pricing.error });
      return;
    }

    const now = new Date().toISOString();
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const orderNumber = `YV-${Math.floor(100000 + Math.random() * 899999)}`;

    const order: StoredOrder = {
      id: orderId,
      orderNumber,
      customerName: customerName.trim(),
      phone: phone.trim(),
      city: city.trim(),
      address: typeof address === 'string' ? address.trim() : '',
      paymentMethod,
      subtotal: pricing.subtotal,
      deliveryFee: pricing.deliveryFee,
      total: pricing.total,
      itemCount: pricing.itemCount,
      status: 'new',
      workshopNote: '',
      items: pricing.items,
      createdAt: now,
      updatedAt: now,
    };

    insertOrder(order);

    const paymentLabel =
      order.paymentMethod === 'cod'
        ? 'Оплата при отриманні'
        : order.paymentMethod === 'iban'
          ? 'Рахунок IBAN'
          : 'Передоплата 30%';
    const itemsLines = order.items
      .map(
        (item, idx) =>
          `${idx + 1}. ${item.productName} (${item.finishName}) × ${item.quantity} — ${item.lineTotal.toLocaleString('uk-UA')} ₴`
      )
      .join('\n');
    const deliveryLabel =
      order.deliveryFee === 0
        ? 'Безкоштовно'
        : `${order.deliveryFee.toLocaleString('uk-UA')} ₴`;

    void sendTelegramWorkshopNotification(
      'order',
      orderNumber,
      [
        `Клієнт: ${order.customerName}`,
        `Телефон: ${order.phone}`,
        `Місто: ${order.city}${order.address ? `, ${order.address}` : ''}`,
        `Оплата: ${paymentLabel}`,
        '',
        'Товари:',
        itemsLines,
        '',
        `Доставка: ${deliveryLabel}`,
        `Разом: ${order.total.toLocaleString('uk-UA')} ₴`,
      ].join('\n')
    );

    res.status(201).json({
      id: order.id,
      orderNumber: order.orderNumber,
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      total: order.total,
      itemCount: order.itemCount,
      items: order.items,
    });
  });

  // Public PII-free order tracking
  app.get('/api/orders/status/:orderNumber', (req, res) => {
    const normalized = String(req.params.orderNumber || '')
      .trim()
      .toUpperCase()
      .replace(/^#/, '');
    if (!/^YV-[0-9]{4,8}$/.test(normalized)) {
      res.status(400).json({ error: 'Введіть номер у форматі YV-123456.' });
      return;
    }
    const status = getPublicOrderStatus(normalized);
    if (!status) {
      res.status(404).json({ error: 'Замовлення не знайдено.' });
      return;
    }
    res.json(status);
  });

  // Custom estimate calculation
  app.post('/api/pricing/custom', (req, res) => {
    const { typeId, woodId, widthCm, depthCm, heightCm } = req.body ?? {};
    const furnitureType = CUSTOM_FURNITURE_TYPES.find((t) => t.id === typeId);
    const wood = CUSTOM_WOOD_FACTORS.find((w) => w.id === woodId);
    const width = Number(widthCm);
    const depth = Number(depthCm);
    const height = Number(heightCm);

    if (
      !furnitureType ||
      !wood ||
      !Number.isFinite(width) ||
      !Number.isFinite(depth) ||
      !Number.isFinite(height) ||
      width < 20 ||
      width > 600 ||
      depth < 20 ||
      depth > 300 ||
      height < 20 ||
      height > 350
    ) {
      res.status(400).json({ error: 'Перевірте коректність типу виробу, породи та габаритів.' });
      return;
    }

    const sizeRatio = width / 180;
    const estimateMin =
      Math.round((furnitureType.baseEstimate * wood.factor * (0.75 + sizeRatio * 0.25)) / 500) * 500;
    const estimateMax = Math.round((estimateMin * 1.18) / 500) * 500;

    res.json({
      furnitureType: furnitureType.label,
      woodSpecies: wood.label,
      widthCm: Math.round(width),
      depthCm: Math.round(depth),
      heightCm: Math.round(height),
      estimateMin,
      estimateMax,
    });
  });

  // Create custom furniture commission request
  app.post('/api/custom-orders', (req, res) => {
    const { typeId, woodId, widthCm, depthCm, heightCm, notes, contactName, contactPhone } =
      req.body ?? {};
    const furnitureType = CUSTOM_FURNITURE_TYPES.find((t) => t.id === typeId);
    const wood = CUSTOM_WOOD_FACTORS.find((w) => w.id === woodId);
    const width = Number(widthCm);
    const depth = Number(depthCm);
    const height = Number(heightCm);

    if (
      !furnitureType ||
      !wood ||
      !Number.isFinite(width) ||
      !Number.isFinite(depth) ||
      !Number.isFinite(height) ||
      width < 20 ||
      width > 600 ||
      depth < 20 ||
      depth > 300 ||
      height < 20 ||
      height > 350 ||
      typeof contactName !== 'string' ||
      contactName.trim().length < 2 ||
      contactName.trim().length > 120 ||
      typeof contactPhone !== 'string' ||
      contactPhone.trim().length < 5 ||
      contactPhone.trim().length > 64 ||
      (notes !== undefined && (typeof notes !== 'string' || notes.trim().length > 1000))
    ) {
      res.status(400).json({ error: 'Перевірте коректність габаритів та контактних даних.' });
      return;
    }

    const sizeRatio = width / 180;
    const estimateMin =
      Math.round((furnitureType.baseEstimate * wood.factor * (0.75 + sizeRatio * 0.25)) / 500) * 500;
    const estimateMax = Math.round((estimateMin * 1.18) / 500) * 500;
    const now = new Date().toISOString();
    const requestId = `prj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ticketNumber = `PRJ-${Math.floor(10000 + Math.random() * 89999)}`;

    const record: StoredCustomOrder = {
      id: requestId,
      ticketNumber,
      furnitureType: furnitureType.label,
      woodSpecies: wood.label,
      widthCm: Math.round(width),
      depthCm: Math.round(depth),
      heightCm: Math.round(height),
      estimateMin,
      estimateMax,
      notes: typeof notes === 'string' ? notes.trim() : '',
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      status: 'new',
      workshopNote: '',
      createdAt: now,
      updatedAt: now,
    };

    insertCustomOrder(record);

    void sendTelegramWorkshopNotification(
      'custom',
      ticketNumber,
      [
        `Клієнт: ${record.contactName}`,
        `Контакт: ${record.contactPhone}`,
        `Виріб: ${record.furnitureType}`,
        `Порода: ${record.woodSpecies}`,
        `Габарити: ${record.widthCm} × ${record.depthCm} × ${record.heightCm} см`,
        `Орієнтовний бюджет: ${record.estimateMin.toLocaleString('uk-UA')}–${record.estimateMax.toLocaleString('uk-UA')} ₴`,
        record.notes ? `Коментар: ${record.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    );

    res.status(201).json({
      id: record.id,
      ticketNumber: record.ticketNumber,
      estimateMin: record.estimateMin,
      estimateMax: record.estimateMax,
      furnitureType: record.furnitureType,
      woodSpecies: record.woodSpecies,
    });
  });

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/auth-status', (_req, res) => {
    res.json({
      needsSetup: isAdminSetupNeeded(),
      envManaged: hasEnvAdminCredentials(),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (!isAdminSetupNeeded()) {
      res.status(409).json({ error: 'Адміністратора вже налаштовано. Увійдіть за логіном та паролем.' });
      return;
    }

    const { username, password } = req.body ?? {};
    if (
      typeof username !== 'string' ||
      !/^[a-zA-Z0-9_.-]{2,64}$/.test(username.trim()) ||
      typeof password !== 'string' ||
      password.length < 5 ||
      password.length > 128
    ) {
      res.status(400).json({
        error: 'Логін має містити 2–64 латинські символи/цифри, а пароль — від 5 символів.',
      });
      return;
    }

    try {
      const cleanUser = username.trim();
      const token = handleBootstrapAdmin(cleanUser, password);
      res.status(201).json({ token, username: cleanUser });
    } catch (err) {
      res.status(409).json({
        error: err instanceof Error ? err.message : 'Не вдалося зберегти облікові дані.',
      });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({ error: 'Забагато спроб входу. Зачекайте 15 хвилин.' });
      return;
    }

    if (isAdminSetupNeeded()) {
      res.status(409).json({ error: 'Спершу створіть логін і пароль адміністратора.' });
      return;
    }

    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Вкажіть логін та пароль.' });
      return;
    }

    if (!verifyAdminLogin(username.trim(), password)) {
      res.status(401).json({ error: 'Невірний логін або пароль.' });
      return;
    }

    resetLoginRateLimit(clientIp);
    const cleanUser = username.trim();
    const token = issueAdminToken(cleanUser);
    res.json({ token, username: cleanUser });
  });

  app.get('/api/admin/me', requireAdminAuth, (req: AdminRequest, res) => {
    res.json({
      username: req.adminUsername,
      envManaged: hasEnvAdminCredentials(),
    });
  });

  app.post('/api/admin/credentials', requireAdminAuth, (req: AdminRequest, res) => {
    const { currentPassword, newUsername, newPassword } = req.body ?? {};
    if (
      typeof currentPassword !== 'string' ||
      typeof newUsername !== 'string' ||
      !/^[a-zA-Z0-9_.-]{2,64}$/.test(newUsername.trim()) ||
      typeof newPassword !== 'string' ||
      newPassword.length < 5 ||
      newPassword.length > 128
    ) {
      res.status(400).json({
        error:
          'Новий логін має містити 2–64 латинські символи/цифри, а новий пароль — від 5 символів.',
      });
      return;
    }

    try {
      const cleanUser = newUsername.trim();
      const token = handleChangeAdminCredentials(currentPassword, cleanUser, newPassword);
      res.json({ token, username: cleanUser });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Не вдалося оновити логін і пароль.',
      });
    }
  });

  // --- Protected Admin Data Endpoints ---
  app.get('/api/admin/orders', requireAdminAuth, (_req, res) => {
    res.json({ orders: listOrders() });
  });

  app.patch('/api/admin/orders/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '');
    const { status, workshopNote } = req.body ?? {};
    if (
      !VALID_ORDER_STATUSES.includes(status) ||
      typeof workshopNote !== 'string' ||
      workshopNote.length > 500
    ) {
      res.status(400).json({ error: 'Некоректний статус або довжина нотатки.' });
      return;
    }
    const updated = updateOrderStatusAndNote(id, status, workshopNote.trim());
    if (!updated) {
      res.status(404).json({ error: 'Замовлення не знайдено.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/admin/orders/:id', requireAdminAuth, (req, res) => {
    const deleted = deleteOrderById(String(req.params.id || ''));
    if (!deleted) {
      res.status(404).json({ error: 'Замовлення не знайдено.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/custom-orders', requireAdminAuth, (_req, res) => {
    res.json({ customOrders: listCustomOrders() });
  });

  app.patch('/api/admin/custom-orders/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '');
    const { status, workshopNote } = req.body ?? {};
    if (
      !VALID_CUSTOM_STATUSES.includes(status) ||
      typeof workshopNote !== 'string' ||
      workshopNote.length > 500
    ) {
      res.status(400).json({ error: 'Некоректний статус або довжина нотатки.' });
      return;
    }
    const updated = updateCustomOrderStatusAndNote(id, status, workshopNote.trim());
    if (!updated) {
      res.status(404).json({ error: 'Заявку не знайдено.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/admin/custom-orders/:id', requireAdminAuth, (req, res) => {
    const deleted = deleteCustomOrderById(String(req.params.id || ''));
    if (!deleted) {
      res.status(404).json({ error: 'Заявку не знайдено.' });
      return;
    }
    res.json({ ok: true });
  });

  // Legacy stock/lead-time quick override
  app.put('/api/admin/products/:productId', requireAdminAuth, (req, res) => {
    const productId = String(req.params.productId || '');
    const catalog = getEffectiveCatalog();
    if (!catalog.some((p) => p.id === productId)) {
      res.status(404).json({ error: 'Виріб не знайдено.' });
      return;
    }
    const { inStock, leadTime } = req.body ?? {};
    if (
      typeof inStock !== 'boolean' ||
      typeof leadTime !== 'string' ||
      leadTime.trim().length < 2 ||
      leadTime.trim().length > 120
    ) {
      res.status(400).json({ error: 'Некоректні параметри наявності.' });
      return;
    }
    upsertProductOverride(productId, inStock, leadTime.trim());
    res.json({ ok: true });
  });

  app.delete('/api/admin/products/:productId', requireAdminAuth, (req, res) => {
    deleteProductOverride(String(req.params.productId || ''));
    res.json({ ok: true });
  });

  // Full Dynamic Product Catalog CRUD
  app.get('/api/admin/catalog', requireAdminAuth, (_req, res) => {
    res.json({
      products: getEffectiveCatalog(),
      defaultProductIds: PRODUCTS.map((p) => p.id),
    });
  });

  app.post('/api/admin/catalog', requireAdminAuth, (req, res) => {
    const validated = validateAndSanitizeProduct(req.body);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    upsertCatalogProduct(validated.product);
    res.status(201).json({ product: validated.product });
  });

  app.put('/api/admin/catalog/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(id)) {
      res.status(400).json({ error: 'Некоректний ідентифікатор товару.' });
      return;
    }
    const validated = validateAndSanitizeProduct(req.body, id);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    upsertCatalogProduct(validated.product);
    res.json({ product: validated.product });
  });

  app.delete('/api/admin/catalog/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    deleteCatalogProduct(id);
    res.json({ ok: true });
  });

  app.post('/api/admin/catalog/restore-all', requireAdminAuth, (_req, res) => {
    restoreAllBaseCatalogProducts();
    res.json({ products: getEffectiveCatalog() });
  });

  app.post('/api/admin/catalog/:id/reset', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    const ok = resetCatalogProductToDefault(id);
    if (!ok) {
      res.status(404).json({ error: 'Базовий шаблон для цього виробу відсутній.' });
      return;
    }
    res.json({ products: getEffectiveCatalog() });
  });

  // Site Content (CMS) CRUD
  app.get('/api/admin/site-content', requireAdminAuth, (_req, res) => {
    res.json({ siteContent: getEffectiveSiteContent() });
  });

  app.put('/api/admin/site-content', requireAdminAuth, (req, res) => {
    const validated = validateAndSanitizeSiteContent(req.body);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    saveSiteContent(validated.content);
    res.json({ siteContent: validated.content });
  });

  app.post('/api/admin/site-content/reset', requireAdminAuth, (_req, res) => {
    resetSiteContent();
    res.json({ siteContent: getEffectiveSiteContent() });
  });

  // Telegram Bot Settings (Admin-only; bot token is never returned raw)
  app.get('/api/admin/telegram', requireAdminAuth, (_req, res) => {
    const cfg = getEffectiveTelegramConfig();
    res.json({
      enabled: cfg.enabled,
      hasBotToken: Boolean(cfg.botToken),
      botTokenMasked: maskTelegramToken(cfg.botToken),
      chatId: cfg.chatId,
      source: cfg.source,
      updatedAt: cfg.updatedAt,
    });
  });

  app.put('/api/admin/telegram', requireAdminAuth, (req, res) => {
    const { botToken, chatId, enabled } = req.body ?? {};
    const current = getEffectiveTelegramConfig();

    const nextToken =
      typeof botToken === 'string' && botToken.trim().length > 0
        ? botToken.trim()
        : current.botToken;
    const nextChatId = typeof chatId === 'string' ? chatId.trim() : '';
    const nextEnabled = typeof enabled === 'boolean' ? enabled : true;

    if (!nextToken) {
      res.status(400).json({ error: 'Вкажіть токен Telegram-бота від @BotFather.' });
      return;
    }
    if (!TELEGRAM_TOKEN_REGEX.test(nextToken)) {
      res.status(400).json({
        error: 'Некоректний формат токена бота (очікується вигляд 123456789:ABCdef...).',
      });
      return;
    }
    if (!nextChatId || !TELEGRAM_CHAT_ID_REGEX.test(nextChatId)) {
      res.status(400).json({
        error: 'Вкажіть коректний Chat ID (числовий ID користувача/групи або @username каналу).',
      });
      return;
    }

    saveTelegramSettings(nextToken, nextChatId, nextEnabled);
    const updated = getEffectiveTelegramConfig();
    res.json({
      enabled: updated.enabled,
      hasBotToken: Boolean(updated.botToken),
      botTokenMasked: maskTelegramToken(updated.botToken),
      chatId: updated.chatId,
      source: updated.source,
      updatedAt: updated.updatedAt,
    });
  });

  app.delete('/api/admin/telegram', requireAdminAuth, (_req, res) => {
    clearTelegramSettings();
    const fallback = getEffectiveTelegramConfig();
    res.json({
      enabled: fallback.enabled,
      hasBotToken: Boolean(fallback.botToken),
      botTokenMasked: maskTelegramToken(fallback.botToken),
      chatId: fallback.chatId,
      source: fallback.source,
      updatedAt: fallback.updatedAt,
    });
  });

  app.post('/api/admin/telegram/test', requireAdminAuth, async (req, res) => {
    const { botToken, chatId } = req.body ?? {};
    const current = getEffectiveTelegramConfig();

    const targetToken =
      typeof botToken === 'string' && botToken.trim().length > 0
        ? botToken.trim()
        : current.botToken;
    const targetChatId =
      typeof chatId === 'string' && chatId.trim().length > 0
        ? chatId.trim()
        : current.chatId;

    if (!targetToken || !targetChatId) {
      res.status(400).json({
        error: 'Спершу введіть токен бота та Chat ID користувача.',
      });
      return;
    }
    if (!TELEGRAM_TOKEN_REGEX.test(targetToken)) {
      res.status(400).json({
        error: 'Некоректний формат токена бота.',
      });
      return;
    }
    if (!TELEGRAM_CHAT_ID_REGEX.test(targetChatId)) {
      res.status(400).json({
        error: 'Некоректний формат Chat ID користувача.',
      });
      return;
    }

    const content = getEffectiveSiteContent();
    const testResult = await sendTelegramMessageDirect(
      targetToken,
      targetChatId,
      `Тестове сповіщення від майстерні «${content.brandName}».\nНові замовлення та заявки на індивідуальний прорахунок надходитимуть у цей чат.`
    );

    if (!testResult.ok) {
      res.status(400).json({
        error: `Telegram відхилив запит: ${testResult.error}. Переконайтесь, що токен правильний і ви натиснули /start у своєму боті.`,
      });
      return;
    }

    res.json({ ok: true });
  });

  // Catch-all for unknown /api routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API маршрут не знайдено.' });
  });

  // Frontend serving: Vite middleware in dev, static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Yavir backend listening on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
