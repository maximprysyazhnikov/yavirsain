import { useEffect, useState } from 'react';
import { Check, Clock, Ruler, ShieldCheck, X } from 'lucide-react';
import { FurnitureProduct, WoodFinishOption, formatUAH } from '../data/furniture';

interface ProductModalProps {
  product: FurnitureProduct | null;
  onClose: () => void;
  onAddToCart: (product: FurnitureProduct, finish: WoodFinishOption) => void;
  warrantyNote?: string;
  freeDeliveryThreshold?: number;
}

export function ProductModal({
  product,
  onClose,
  onAddToCart,
  warrantyNote = 'Гарантія на конструкцію 15 років',
  freeDeliveryThreshold = 35000,
}: ProductModalProps) {
  const [selectedFinish, setSelectedFinish] = useState<WoodFinishOption | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedFinish(product.finishes[0]);
      setImgFailed(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product || !selectedFinish) return null;

  const finalPrice = product.basePrice + selectedFinish.priceDelta;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#191816]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#F9F8F6] border border-[#E4DFD6] rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити вікно товару"
          className="absolute top-4 right-4 z-10 inline-flex items-center justify-center w-10 h-10 bg-white/90 hover:bg-white text-[#191816] border border-[#E4DFD6] rounded-md transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Gallery & Specifications */}
          <div className="lg:col-span-6 bg-[#EFECE6] flex flex-col">
            <div className="aspect-[4/3] w-full overflow-hidden">
              {!imgFailed ? (
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-sm text-[#524C45]">
                  {product.name}
                </div>
              )}
            </div>

            <div className="p-6 space-y-3 border-t border-[#E4DFD6] text-xs sm:text-sm text-[#524C45]">
              <div className="flex items-start gap-2.5">
                <Ruler className="w-4 h-4 mt-0.5 text-[#283D32] shrink-0" aria-hidden="true" />
                <div>
                  <span className="font-medium text-[#191816]">Габарити (Д × Ш × В): </span>
                  <span className="tabular-nums">{product.dimensions}</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 mt-0.5 text-[#283D32] shrink-0" aria-hidden="true" />
                <div>
                  <span className="font-medium text-[#191816]">Зʼєднання: </span>
                  <span>{product.joinery}</span>
                </div>
              </div>
              <p className="text-xs text-[#6B635B] pt-1">
                Покриття: {product.finishType}. Можлива зміна розмірів під ваш інтерʼєр.
              </p>
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-white">
            <div className="space-y-5">
              <div className="space-y-2 pr-8">
                <div className="text-xs text-[#6B635B]">
                  {product.categoryLabel} · Ручна робота
                </div>
                <h2
                  id="pdp-title"
                  className="font-display text-2xl sm:text-3xl font-semibold text-[#191816]"
                >
                  {product.name}
                </h2>
                <div className="text-2xl font-semibold text-[#191816] tabular-nums pt-1">
                  {formatUAH(finalPrice)}
                </div>
              </div>

              <p className="text-sm text-[#524C45] leading-relaxed">{product.description}</p>

              {/* Wood & Finish Selector */}
              <div className="space-y-2.5 pt-2 border-t border-[#F0ECE4]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#191816]">Порода та оздоблення</span>
                  <span className="text-[#6B635B]">{selectedFinish.name}</span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {product.finishes.map((finish) => {
                    const active = finish.id === selectedFinish.id;
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        onClick={() => setSelectedFinish(finish)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#283D32] bg-[#F2F5F3] text-[#191816]'
                            : 'border-[#E4DFD6] bg-white hover:bg-[#FAF8F5] text-[#524C45]'
                        }`}
                      >
                        <span className="flex items-center gap-3 text-sm font-medium">
                          <span
                            className="w-4 h-4 rounded-sm border border-black/15 shrink-0"
                            style={{ backgroundColor: finish.swatchHex }}
                            aria-hidden="true"
                          />
                          <span>{finish.name}</span>
                        </span>
                        <span className="text-xs tabular-nums text-[#6B635B]">
                          {finish.priceDelta === 0
                            ? 'Базова ціна'
                            : finish.priceDelta > 0
                              ? `+${formatUAH(finish.priceDelta)}`
                              : formatUAH(finish.priceDelta)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Availability Status (icon + explicit text, never hue-only) */}
              <div className="flex items-center gap-2 text-xs sm:text-sm text-[#283D32] font-medium">
                {selectedFinish.leadTime.includes('В наявності') ? (
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{selectedFinish.leadTime}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E4DFD6] flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onAddToCart(product, selectedFinish);
                  onClose();
                }}
                className="w-full py-3 px-5 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#283D32]"
              >
                Додати до кошика · {formatUAH(finalPrice)}
              </button>
              <p className="text-xs text-center text-[#6B635B]">
                {warrantyNote} · Безкоштовна доставка від {formatUAH(freeDeliveryThreshold)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
