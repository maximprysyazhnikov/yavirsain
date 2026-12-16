import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Package, Search, Truck, X, XCircle } from 'lucide-react';
import { formatUAH } from '../data/furniture';
import { PublicOrderStatusResponse, trackOrderStatus } from '../api';
import { OrderStatusValue } from '../firebase';

interface OrderTrackingModalProps {
  isOpen: boolean;
  initialOrderNumber?: string;
  onClose: () => void;
}

const STATUS_LABELS: Record<OrderStatusValue, string> = {
  new: 'Замовлення прийнято в обробку',
  in_production: 'У роботі в столярному цеху',
  ready: 'Готово до відправки',
  shipped: 'Передано в доставку',
  completed: 'Доставлено клієнту',
  cancelled: 'Скасовано',
};

function StatusIcon({ status }: { status: OrderStatusValue }) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="w-4 h-4 text-[#283D32] shrink-0" aria-hidden="true" />;
    case 'shipped':
      return <Truck className="w-4 h-4 text-[#283D32] shrink-0" aria-hidden="true" />;
    case 'ready':
    case 'in_production':
      return <Package className="w-4 h-4 text-[#283D32] shrink-0" aria-hidden="true" />;
    case 'cancelled':
      return <XCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />;
    default:
      return <Clock className="w-4 h-4 text-[#283D32] shrink-0" aria-hidden="true" />;
  }
}

export function OrderTrackingModal({
  isOpen,
  initialOrderNumber = '',
  onClose,
}: OrderTrackingModalProps) {
  const [queryNumber, setQueryNumber] = useState(initialOrderNumber);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PublicOrderStatusResponse | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setQueryNumber(initialOrderNumber);
      setError('');
      setResult(null);
      setSearched(false);
    }
  }, [isOpen, initialOrderNumber]);

  if (!isOpen) return null;

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSearched(false);
    setLoading(true);
    try {
      const data = await trackOrderStatus(queryNumber);
      setResult(data);
      setSearched(true);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Не вдалося перевірити статус.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#191816]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Відстеження замовлення"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#F9F8F6] border border-[#E4DFD6] rounded-xl shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#191816]">
            Статус замовлення
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити вікно відстеження"
            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-[#524C45] hover:bg-[#EFECE6] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleLookup} className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-xs text-[#524C45]">Номер замовлення (наприклад, YV-482910)</span>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={queryNumber}
                onChange={(e) => setQueryNumber(e.target.value)}
                placeholder="YV-482910"
                className="flex-1 px-3 py-2 text-sm bg-white border border-[#E4DFD6] rounded-md uppercase tabular-nums focus:outline-none focus:border-[#283D32]"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? 'Пошук...' : 'Знайти'}</span>
              </button>
            </div>
          </label>
        </form>

        {error && (
          <p className="text-xs text-red-700 font-medium" role="alert">
            {error}
          </p>
        )}

        {searched && !result && !error && (
          <div className="p-4 bg-white border border-[#E4DFD6] rounded-lg text-sm text-[#524C45]">
            Замовлення з номером <span className="font-semibold text-[#191816]">{queryNumber}</span>{' '}
            не знайдено. Перевірте правильність номера.
          </div>
        )}

        {result && (
          <div className="p-4 bg-white border border-[#E4DFD6] rounded-lg space-y-3">
            <div className="flex items-center justify-between text-xs text-[#6B635B]">
              <span>Номер замовлення</span>
              <span className="font-semibold text-[#191816] tabular-nums">
                #{result.orderNumber}
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191816]">
              <StatusIcon status={result.status} />
              <span>{STATUS_LABELS[result.status]}</span>
            </div>
            <div className="pt-2 border-t border-[#F0ECE4] flex justify-between text-xs text-[#524C45]">
              <span className="tabular-nums">Виробів: {result.itemCount} шт.</span>
              <span className="font-semibold text-[#191816] tabular-nums">
                {formatUAH(result.total)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
