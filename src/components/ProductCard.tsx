import { useState } from 'react';
import { FurnitureProduct, WoodFinishOption, formatUAH } from '../data/furniture';

interface ProductCardProps {
  product: FurnitureProduct;
  onSelect: (product: FurnitureProduct) => void;
  onQuickAdd: (product: FurnitureProduct, finish: WoodFinishOption) => void;
}

export function ProductCard({ product, onSelect, onQuickAdd }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const defaultFinish = product.finishes[0];

  return (
    <article className="group flex flex-col bg-white border border-[#E4DFD6] rounded-lg overflow-hidden transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      {/* 4:3 Studio Image Container */}
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full bg-[#EFECE6] overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#283D32]"
        aria-label={`Переглянути деталі: ${product.name}`}
      >
        {!imgFailed ? (
          <img
            src={product.image}
            alt={`${product.name} — ${product.defaultWood}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#EFECE6] to-[#E3DDD2] text-[#524C45]">
            <svg
              viewBox="0 0 64 48"
              className="w-12 h-10 mb-2 stroke-[#6B635B] fill-none"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="8" y="14" width="48" height="6" rx="1" />
              <line x1="14" y1="20" x2="12" y2="42" />
              <line x1="50" y1="20" x2="52" y2="42" />
            </svg>
            <span className="text-xs font-medium text-center">{product.name}</span>
          </div>
        )}
      </button>

      {/* Card Body with uniform field order */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-6 gap-4">
        <div className="space-y-1.5">
          {/* Quiet unboxed metadata line */}
          <div className="flex items-center gap-2 text-xs text-[#6B635B]">
            <span>{product.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{product.inStock ? 'В наявності' : 'Під замовлення'}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#283D32]"
          >
            <h3 className="text-base sm:text-lg font-semibold text-[#191816] group-hover:text-[#283D32] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-xs sm:text-sm text-[#6B635B] tabular-nums">
            {product.defaultWood} · {product.dimensions}
          </p>
        </div>

        <div className="pt-3 border-t border-[#F0ECE4] flex items-center justify-between gap-3">
          <span className="text-base font-semibold text-[#191816] tabular-nums">
            {formatUAH(product.basePrice)}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelect(product)}
              className="px-3 py-2 text-xs font-medium text-[#524C45] hover:text-[#191816] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Деталі
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd(product, defaultFinish)}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#283D32]"
            >
              До кошика
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
