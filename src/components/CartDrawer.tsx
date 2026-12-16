import { useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, Truck, X } from 'lucide-react';
import { CartItem, FREE_DELIVERY_THRESHOLD, formatUAH } from '../data/furniture';
import { createOrder } from '../api';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, finishId: string, delta: number) => void;
  onRemoveItem: (productId: string, finishId: string) => void;
  onClearCart: () => void;
  onOpenTracking: (orderNumber: string) => void;
  freeDeliveryThreshold?: number;
  deliveryFeeAmount?: number;
}

interface OrderConfirmation {
  orderNumber: string;
  customerName: string;
  phone: string;
  city: string;
  paymentLabel: string;
  total: number;
  itemCount: number;
}

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOpenTracking,
  freeDeliveryThreshold = FREE_DELIVERY_THRESHOLD,
  deliveryFeeAmount = 1400,
}: CartDrawerProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState<'cod' | 'iban' | 'prepay'>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + (item.product.basePrice + item.finish.priceDelta) * item.quantity,
    0
  );
  const freeDelivery = subtotal >= freeDeliveryThreshold || subtotal === 0;
  const deliveryFee = freeDelivery ? 0 : deliveryFeeAmount;
  const total = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, freeDeliveryThreshold - subtotal);

  const paymentLabels = {
    cod: 'Оплата при отриманні (після огляду)',
    iban: 'Оплата на рахунок ФОП',
    prepay: 'Передплата 30% на матеріали, решта при отриманні',
  };

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !city.trim()) {
      setError('Будь ласка, вкажіть імʼя, контактний телефон та місто доставки.');
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      const saved = await createOrder({
        items,
        customerName: name,
        phone,
        city,
        address,
        paymentMethod: payment,
      });

      setConfirmation({
        orderNumber: saved.orderNumber,
        customerName: name.trim(),
        phone: phone.trim(),
        city: `${city.trim()}${address.trim() ? `, ${address.trim()}` : ''}`,
        paymentLabel: paymentLabels[payment],
        total: saved.total,
        itemCount: saved.itemCount,
      });
      onClearCart();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не вдалося оформити замовлення. Спробуйте ще раз.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191816]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Кошик та оформлення замовлення"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg h-full bg-[#F9F8F6] border-l border-[#E4DFD6] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E4DFD6] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#191816]">
              {confirmation ? 'Замовлення підтверджено' : 'Ваш кошик'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (confirmation) setConfirmation(null);
              onClose();
            }}
            aria-label="Закрити кошик"
            className="inline-flex items-center justify-center w-10 h-10 text-[#524C45] hover:text-[#191816] hover:bg-[#EFECE6] rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {confirmation ? (
            <div className="bg-white border border-[#E4DFD6] rounded-lg p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-[#283D32]">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-sm font-semibold">
                  Замовлення #{confirmation.orderNumber} збережено — готуємо до відправки
                </span>
              </div>

              <p className="text-sm text-[#524C45] leading-relaxed">
                Дякуємо, {confirmation.customerName}. Майстер звʼяжеться з вами за номером{' '}
                <span className="font-medium text-[#191816] tabular-nums">{confirmation.phone}</span>{' '}
                протягом 2 годин у робочий час для узгодження дати доставки.
              </p>

              <dl className="pt-3 border-t border-[#F0ECE4] space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6B635B]">Кількість виробів</dt>
                  <dd className="font-medium text-[#191816] tabular-nums">
                    {confirmation.itemCount} шт.
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6B635B]">Доставка</dt>
                  <dd className="font-medium text-[#191816] text-right">{confirmation.city}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6B635B]">Оплата</dt>
                  <dd className="font-medium text-[#191816] text-right">
                    {confirmation.paymentLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pt-2 border-t border-[#F0ECE4] text-base">
                  <dt className="font-semibold text-[#191816]">До сплати</dt>
                  <dd className="font-semibold text-[#191816] tabular-nums">
                    {formatUAH(confirmation.total)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const ordNum = confirmation.orderNumber;
                    setConfirmation(null);
                    onClose();
                    onOpenTracking(ordNum);
                  }}
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-[#191816] border border-[#E4DFD6] hover:bg-[#FAF8F5] rounded-md transition-colors cursor-pointer"
                >
                  Відстежити статус
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors cursor-pointer"
                >
                  До каталогу
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-base font-medium text-[#191816]">Кошик порожній</p>
              <p className="text-sm text-[#6B635B] max-w-xs mx-auto">
                Оберіть меблі з каталогу або залиште заявку на виготовлення за індивідуальними
                розмірами.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors cursor-pointer"
              >
                Переглянути колекцію
              </button>
            </div>
          ) : (
            <>
              {/* Delivery threshold indicator */}
              <div className="flex items-center gap-2.5 px-4 py-3 bg-white border border-[#E4DFD6] rounded-md text-xs text-[#524C45]">
                <Truck className="w-4 h-4 text-[#283D32] shrink-0" aria-hidden="true" />
                {freeDelivery ? (
                  <span>Для вашого замовлення діє безкоштовна доставка по Україні.</span>
                ) : (
                  <span className="tabular-nums">
                    Додайте ще на {formatUAH(remainingForFree)} для безкоштовної адресної доставки.
                  </span>
                )}
              </div>

              {/* Itemized list */}
              <ul className="space-y-3">
                {items.map((item) => {
                  const unitPrice = item.product.basePrice + item.finish.priceDelta;
                  return (
                    <li
                      key={`${item.product.id}-${item.finish.id}`}
                      className="flex gap-4 p-4 bg-white border border-[#E4DFD6] rounded-lg"
                    >
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 object-cover rounded-sm bg-[#EFECE6] shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#191816] truncate">
                            {item.product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.product.id, item.finish.id)}
                            aria-label={`Видалити ${item.product.name}`}
                            className="text-[#6B635B] hover:text-[#191816] p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-[#6B635B]">{item.finish.name}</p>

                        <div className="pt-1.5 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#E4DFD6] rounded-md">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.product.id, item.finish.id, -1)}
                              aria-label="Зменшити кількість"
                              className="w-8 h-8 inline-flex items-center justify-center text-[#524C45] hover:bg-[#FAF8F5] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-medium tabular-nums text-[#191816]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.product.id, item.finish.id, 1)}
                              aria-label="Збільшити кількість"
                              className="w-8 h-8 inline-flex items-center justify-center text-[#524C45] hover:bg-[#FAF8F5] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="text-sm font-semibold text-[#191816] tabular-nums">
                            {formatUAH(unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Totals & Checkout Form */}
              <form onSubmit={handleCheckout} className="space-y-4 pt-4 border-t border-[#E4DFD6]">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#524C45]">
                    <span>Сума виробів</span>
                    <span className="tabular-nums">{formatUAH(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#524C45]">
                    <span>Адресна доставка по Україні</span>
                    <span className="tabular-nums">
                      {freeDelivery ? 'Безкоштовно' : formatUAH(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E4DFD6] text-base font-semibold text-[#191816]">
                    <span>Разом</span>
                    <span className="tabular-nums">{formatUAH(total)}</span>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <h3 className="text-sm font-semibold text-[#191816]">Дані для оформлення</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-[#524C45]">Імʼя та прізвище *</span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Андрій Мельник"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-[#524C45]">Телефон *</span>
                      <input
                        type="tel"
                        required
                        minLength={7}
                        maxLength={32}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+380 67 000 00 00"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32] tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-[#524C45]">Місто *</span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Львів / Київ"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-[#524C45]">Адреса або відділення</span>
                      <input
                        type="text"
                        maxLength={200}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="вул. Садова, 14"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-[#524C45]">Спосіб оплати</span>
                    <select
                      value={payment}
                      onChange={(e) => setPayment(e.target.value as 'cod' | 'iban' | 'prepay')}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                    >
                      <option value="cod">Оплата при отриманні (після огляду)</option>
                      <option value="iban">Безготівковий рахунок ФОП</option>
                      <option value="prepay">Передплата 30%, решта при отриманні</option>
                    </select>
                  </label>

                  {error && (
                    <p className="text-xs text-red-700 font-medium" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-5 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md transition-colors cursor-pointer min-h-[44px]"
                  >
                    {submitting
                      ? 'Збереження замовлення...'
                      : `Підтвердити замовлення · ${formatUAH(total)}`}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
