import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { CartItem, PRODUCTS } from './data/furniture';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase client is offline. Please verify configuration.');
    }
  }
}
void testConnection();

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

export interface PersistedOrder {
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
  customerUid: string | null;
  workshopNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PersistedOrderItem {
  id: string;
  productId: string;
  productName: string;
  finishId: string;
  finishName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface PublicOrderStatus {
  orderNumber: string;
  status: OrderStatusValue;
  itemCount: number;
  total: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PersistedCustomOrder {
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
  customerUid: string | null;
  workshopNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProductOverrideRecord {
  productId: string;
  inStock: boolean;
  basePrice: number;
  leadTime: string;
}

function generateOrderNumber(): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  return `YV-${num}`;
}

function generateTicketNumber(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `PRJ-${num}`;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function submitOrderToBackendAndFirestore(params: {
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
  // 1. Authoritative server-side pricing verification via Express API
  const pricingRes = await fetch('/api/pricing/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: params.items.map((item) => ({
        productId: item.product.id,
        finishId: item.finish.id,
        quantity: item.quantity,
      })),
    }),
  });

  if (!pricingRes.ok) {
    const errBody = await pricingRes.json().catch(() => ({}));
    throw new Error(errBody.error || 'Помилка перевірки замовлення на сервері.');
  }

  const verified = (await pricingRes.json()) as {
    items: Array<{
      productId: string;
      productName: string;
      finishId: string;
      finishName: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }>;
    itemCount: number;
    subtotal: number;
    deliveryFee: number;
    total: number;
  };

  // 2. Atomic Firestore write (Order + Public Status + Subcollection Items)
  const orderId = generateId('ord');
  const orderNumber = generateOrderNumber();
  const customerUid = auth.currentUser?.uid ?? null;
  const orderRef = doc(db, 'orders', orderId);
  const statusRef = doc(db, 'orderStatuses', orderNumber);

  const batch = writeBatch(db);
  batch.set(orderRef, {
    orderNumber,
    customerName: params.customerName.trim().slice(0, 120),
    phone: params.phone.trim().slice(0, 32),
    city: params.city.trim().slice(0, 100),
    address: params.address.trim().slice(0, 200),
    paymentMethod: params.paymentMethod,
    subtotal: verified.subtotal,
    deliveryFee: verified.deliveryFee,
    total: verified.total,
    itemCount: verified.itemCount,
    status: 'new',
    customerUid,
    workshopNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(statusRef, {
    orderNumber,
    status: 'new',
    itemCount: verified.itemCount,
    total: verified.total,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  verified.items.forEach((line, idx) => {
    const itemRef = doc(db, 'orders', orderId, 'items', `item_${idx}`);
    batch.set(itemRef, line);
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  // 3. Fire-and-forget workshop Telegram notification
  void fetch('/api/notify/workshop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'order',
      referenceNumber: orderNumber,
      summary: `${params.customerName.trim()}, ${params.city.trim()} · ${verified.itemCount} шт. · ${verified.total.toLocaleString('uk-UA')} ₴`,
    }),
  }).catch(() => undefined);

  return {
    orderNumber,
    subtotal: verified.subtotal,
    deliveryFee: verified.deliveryFee,
    total: verified.total,
    itemCount: verified.itemCount,
  };
}

export async function submitCustomOrderToBackendAndFirestore(params: {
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
  // 1. Verify dimensions and estimate via Express backend
  const calcRes = await fetch('/api/pricing/custom', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      typeId: params.typeId,
      woodId: params.woodId,
      widthCm: params.widthCm,
      depthCm: params.depthCm,
      heightCm: params.heightCm,
    }),
  });

  if (!calcRes.ok) {
    const errBody = await calcRes.json().catch(() => ({}));
    throw new Error(errBody.error || 'Помилка розрахунку параметрів.');
  }

  const verified = (await calcRes.json()) as {
    furnitureType: string;
    woodSpecies: string;
    widthCm: number;
    depthCm: number;
    heightCm: number;
    estimateMin: number;
    estimateMax: number;
  };

  // 2. Persist request in Firestore
  const requestId = generateId('prj');
  const ticketNumber = generateTicketNumber();
  const customerUid = auth.currentUser?.uid ?? null;

  try {
    await setDoc(doc(db, 'customOrders', requestId), {
      ticketNumber,
      furnitureType: verified.furnitureType,
      woodSpecies: verified.woodSpecies,
      widthCm: verified.widthCm,
      depthCm: verified.depthCm,
      heightCm: verified.heightCm,
      estimateMin: verified.estimateMin,
      estimateMax: verified.estimateMax,
      notes: params.notes.trim().slice(0, 1000),
      contactName: params.contactName.trim().slice(0, 120),
      contactPhone: params.contactPhone.trim().slice(0, 64),
      status: 'new',
      customerUid,
      workshopNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `customOrders/${requestId}`);
  }

  // 3. Fire-and-forget workshop Telegram notification
  void fetch('/api/notify/workshop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'custom',
      referenceNumber: ticketNumber,
      summary: `${verified.furnitureType} (${verified.woodSpecies}, ${verified.widthCm}×${verified.depthCm}×${verified.heightCm} см) · ${params.contactName.trim()}`,
    }),
  }).catch(() => undefined);

  return {
    ticketNumber,
    estimateMin: verified.estimateMin,
    estimateMax: verified.estimateMax,
    furnitureType: verified.furnitureType,
    woodSpecies: verified.woodSpecies,
  };
}

export async function lookupOrderStatus(rawNumber: string): Promise<PublicOrderStatus | null> {
  const normalized = rawNumber.trim().toUpperCase().replace(/^#/, '');
  if (!/^YV-[0-9]{4,8}$/.test(normalized)) {
    throw new Error('Введіть номер у форматі YV-123456.');
  }
  const path = `orderStatuses/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'orderStatuses', normalized));
    if (!snap.exists()) return null;
    return snap.data() as PublicOrderStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchProductOverrides(): Promise<Record<string, ProductOverrideRecord>> {
  const path = 'products';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const map: Record<string, ProductOverrideRecord> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      map[docSnap.id] = {
        productId: docSnap.id,
        inStock: Boolean(data.inStock),
        basePrice: Number(data.basePrice),
        leadTime: String(data.leadTime),
      };
    });
    return map;
  } catch (error) {
    console.warn('Could not fetch product overrides:', error);
    return {};
  }
}

export async function adminFetchOrders(): Promise<PersistedOrder[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PersistedOrder, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchOrderItems(orderId: string): Promise<PersistedOrderItem[]> {
  const path = `orders/${orderId}/items`;
  try {
    const snap = await getDocs(query(collection(db, 'orders', orderId, 'items'), limit(50)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PersistedOrderItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateOrderStatus(
  orderId: string,
  orderNumber: string,
  status: OrderStatusValue,
  workshopNote: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', orderId), {
    status,
    workshopNote: workshopNote.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'orderStatuses', orderNumber), {
    status,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminFetchCustomOrders(): Promise<PersistedCustomOrder[]> {
  const path = 'customOrders';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PersistedCustomOrder, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateCustomOrder(
  requestId: string,
  status: CustomOrderStatusValue,
  workshopNote: string
): Promise<void> {
  const path = `customOrders/${requestId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'customOrders', requestId), {
      status,
      workshopNote: workshopNote.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveProductOverride(
  productId: string,
  inStock: boolean,
  basePrice: number,
  leadTime: string
): Promise<void> {
  const validProduct = PRODUCTS.some((p) => p.id === productId);
  if (!validProduct) throw new Error('Невідомий товар');
  const path = `products/${productId}`;
  try {
    await setDoc(doc(db, 'products', productId), {
      inStock,
      basePrice: Math.max(1000, Math.round(basePrice)),
      leadTime: leadTime.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminResetProductOverride(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeleteOrder(orderId: string, orderNumber: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const itemsSnap = await getDocs(query(collection(db, 'orders', orderId, 'items'), limit(50)));
    const batch = writeBatch(db);
    itemsSnap.forEach((itemDoc) => {
      batch.delete(itemDoc.ref);
    });
    batch.delete(doc(db, 'orders', orderId));
    batch.delete(doc(db, 'orderStatuses', orderNumber));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeleteCustomOrder(requestId: string): Promise<void> {
  const path = `customOrders/${requestId}`;
  try {
    await deleteDoc(doc(db, 'customOrders', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  role: 'owner' | 'manager';
}

export async function adminFetchTeam(): Promise<AdminMemberRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({
      uid: d.id,
      ...(d.data() as { email: string; role: 'owner' | 'manager' }),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminAddTeamMember(
  uid: string,
  email: string,
  role: 'owner' | 'manager'
): Promise<void> {
  const cleanUid = uid.trim();
  const cleanEmail = email.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('Некоректний UID користувача.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: cleanEmail.slice(0, 160),
      role,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminRemoveTeamMember(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
