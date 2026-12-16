import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { formatUAH, type FurnitureProduct, type WoodFinishOption } from '../../data/furniture';
import {
  apiAdminCreateProduct,
  apiAdminDeleteProduct,
  apiAdminResetProductToDefault,
  apiAdminRestoreAllProducts,
  apiAdminUpdateProduct,
  apiAdminUploadImage,
} from '../../api';

interface CatalogManagerTabProps {
  token: string;
  products: FurnitureProduct[];
  defaultProductIds: string[];
  onCatalogChanged: (nextProducts: FurnitureProduct[]) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const CATEGORY_OPTIONS: { value: FurnitureProduct['category']; label: string }[] = [
  { value: 'tables', label: 'Столи та тумби' },
  { value: 'seating', label: 'Крісла та лави' },
  { value: 'storage', label: 'Комоди' },
];

function createBlankProduct(): Omit<FurnitureProduct, 'id'> {
  return {
    name: '',
    category: 'tables',
    categoryLabel: 'Столи',
    basePrice: 25000,
    dimensions: '180 × 90 × 75 см',
    defaultWood: 'Дуб карпатський',
    joinery: 'Наскрізний шип-паз на дубових шкантах',
    finishType: 'Матова олія-віск Osmo (3 шари)',
    inStock: true,
    leadTime: 'В наявності · відправка за 3 дні',
    shortNote: '',
    description: '',
    image: '/src/assets/images/product_walnut_dining_table_1797459779506.jpg',
    finishes: [
      {
        id: 'oak-natural',
        name: 'Дуб натуральний',
        swatchHex: '#B68D5E',
        priceDelta: 0,
        leadTime: 'В наявності · 3 дні',
      },
    ],
  };
}

export function CatalogManagerTab({
  token,
  products,
  defaultProductIds,
  onCatalogChanged,
  onNotify,
  onError,
}: CatalogManagerTabProps) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<Omit<FurnitureProduct, 'id'>>(createBlankProduct);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function startCreate() {
    setEditingId('new');
    setForm(createBlankProduct());
    setConfirmDeleteId(null);
  }

  function startEdit(product: FurnitureProduct) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      categoryLabel: product.categoryLabel,
      basePrice: product.basePrice,
      dimensions: product.dimensions,
      defaultWood: product.defaultWood,
      joinery: product.joinery,
      finishType: product.finishType,
      inStock: product.inStock,
      leadTime: product.leadTime,
      shortNote: product.shortNote,
      description: product.description,
      image: product.image,
      finishes: product.finishes.map((f) => ({ ...f })),
    });
    setConfirmDeleteId(null);
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    onError('');
    try {
      const url = await apiAdminUploadImage(token, file);
      setForm((prev) => ({ ...prev, image: url }));
      onNotify('Фото завантажено на сервер');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося завантажити фото.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  function updateFinish(index: number, patch: Partial<WoodFinishOption>) {
    setForm((prev) => {
      const next = [...prev.finishes];
      next[index] = { ...next[index], ...patch };
      return { ...prev, finishes: next };
    });
  }

  function addFinish() {
    setForm((prev) => ({
      ...prev,
      finishes: [
        ...prev.finishes,
        {
          id: `finish-${Date.now().toString(36)}`,
          name: 'Горіх натуральний',
          swatchHex: '#5A3E2B',
          priceDelta: 0,
          leadTime: prev.leadTime,
        },
      ],
    }));
  }

  function removeFinish(index: number) {
    setForm((prev) => {
      if (prev.finishes.length <= 1) return prev;
      return {
        ...prev,
        finishes: prev.finishes.filter((_, i) => i !== index),
      };
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError('');
    try {
      if (editingId === 'new') {
        const created = await apiAdminCreateProduct(token, form);
        onCatalogChanged([...products, created]);
        onNotify(`Додано виріб «${created.name}»`);
        setEditingId(null);
      } else if (editingId) {
        const updated = await apiAdminUpdateProduct(token, editingId, form);
        onCatalogChanged(products.map((p) => (p.id === updated.id ? updated : p)));
        onNotify(`Збережено зміни для «${updated.name}»`);
        setEditingId(null);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося зберегти виріб.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setSaving(true);
    onError('');
    try {
      await apiAdminDeleteProduct(token, id);
      onCatalogChanged(products.filter((p) => p.id !== id));
      if (editingId === id) setEditingId(null);
      setConfirmDeleteId(null);
      onNotify('Виріб видалено з каталогу');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося видалити виріб.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefault(id: string) {
    setSaving(true);
    onError('');
    try {
      const nextProducts = await apiAdminResetProductToDefault(token, id);
      onCatalogChanged(nextProducts);
      if (editingId === id) {
        const restored = nextProducts.find((p) => p.id === id);
        if (restored) startEdit(restored);
      }
      onNotify('Початкові параметри виробу відновлено');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося відновити виріб.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreAll() {
    setSaving(true);
    onError('');
    try {
      const nextProducts = await apiAdminRestoreAllProducts(token);
      onCatalogChanged(nextProducts);
      onNotify('Усі базові моделі каталогу відновлено');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося відновити моделі.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#191816]">
            Управління товарами ({products.length})
          </h2>
          <p className="text-xs text-[#6B635B]">
            Додавайте нові меблі, завантажуйте фото, змінюйте ціни, описи, породи та наявність.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleRestoreAll()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#524C45] bg-white border border-[#E4DFD6] hover:bg-[#FAF8F5] rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Відновити видалені базові</span>
          </button>
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Додати виріб</span>
          </button>
        </div>
      </div>

      {/* Product Editor Modal/Panel */}
      {editingId && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#283D32]/30 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F0ECE4]">
            <h3 className="font-display text-lg font-semibold text-[#191816]">
              {editingId === 'new' ? 'Новий виріб у каталозі' : `Редагування: ${form.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Закрити редактор"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#524C45] hover:bg-[#FAF8F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Photo & preview */}
            <div className="lg:col-span-4 space-y-3">
              <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-[#E4DFD6] bg-[#EFECE6]">
                <img
                  src={form.image}
                  alt={form.name || 'Превʼю виробу'}
                  className="w-full h-full object-cover"
                />
              </div>

              <label className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#191816] bg-[#FAF8F5] hover:bg-[#F2EFE9] border border-[#E4DFD6] rounded-md cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#283D32]" aria-hidden="true" />
                <span>{uploadingPhoto ? 'Завантаження фото...' : 'Завантажити фото з пристрою'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingPhoto}
                  onChange={(e) => void handlePhotoUpload(e)}
                  className="sr-only"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#6B635B]">Або пряме посилання на фото</span>
                <input
                  type="text"
                  required
                  value={form.image}
                  onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                  placeholder="/uploads/... або https://..."
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                />
              </label>
            </div>

            {/* Right: Fields */}
            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Назва виробу *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Наприклад: Стіл «Говерла»"
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Базова ціна (₴) *</span>
                  <input
                    type="number"
                    required
                    min={100}
                    max={5000000}
                    value={form.basePrice}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, basePrice: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Розділ фільтру *</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value as FurnitureProduct['category'],
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Мітка типу (на картці) *</span>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={form.categoryLabel}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, categoryLabel: e.target.value }))
                    }
                    placeholder="Столи / Крісла / Комоди"
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Габарити *</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={form.dimensions}
                    onChange={(e) => setForm((prev) => ({ ...prev, dimensions: e.target.value }))}
                    placeholder="200 × 95 × 75 см"
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Основна порода дерева *</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={form.defaultWood}
                    onChange={(e) => setForm((prev) => ({ ...prev, defaultWood: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#191816]">Наявність</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          inStock: !prev.inStock,
                          leadTime: !prev.inStock
                            ? 'В наявності · відправка за 3 дні'
                            : 'Під замовлення · 4–5 тижнів',
                        }))
                      }
                      className={`w-full px-3 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                        form.inStock
                          ? 'border-[#283D32] bg-[#F2F5F3] text-[#283D32]'
                          : 'border-[#E4DFD6] bg-[#FAF8F5] text-[#524C45]'
                      }`}
                    >
                      {form.inStock ? 'В наявності' : 'Під замовлення'}
                    </button>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#191816]">Термін *</span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={form.leadTime}
                      onChange={(e) => setForm((prev) => ({ ...prev, leadTime: e.target.value }))}
                      className="w-full px-2.5 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Столярні зʼєднання</span>
                  <input
                    type="text"
                    maxLength={140}
                    value={form.joinery}
                    onChange={(e) => setForm((prev) => ({ ...prev, joinery: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#191816]">Фінішне покриття</span>
                  <input
                    type="text"
                    maxLength={140}
                    value={form.finishType}
                    onChange={(e) => setForm((prev) => ({ ...prev, finishType: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#191816]">Детальний опис виробу *</span>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Опишіть матеріали, товщину дошки, конструкцію та особливості догляду..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                />
              </label>
            </div>
          </div>

          {/* Wood finishes editor */}
          <div className="pt-4 border-t border-[#F0ECE4] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#191816]">
                Варіанти порід та оздоблення ({form.finishes.length})
              </span>
              <button
                type="button"
                onClick={addFinish}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#283D32] bg-[#F2F5F3] hover:bg-[#E4EDE7] rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Додати варіант</span>
              </button>
            </div>

            <div className="space-y-2">
              {form.finishes.map((fin, idx) => (
                <div
                  key={`${fin.id}-${idx}`}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#FAF8F5] p-2.5 rounded-md border border-[#E4DFD6]"
                >
                  <div className="sm:col-span-1 flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label="Колір зразка"
                      value={fin.swatchHex}
                      onChange={(e) => updateFinish(idx, { swatchHex: e.target.value })}
                      className="w-8 h-8 p-0.5 rounded-sm border border-[#E4DFD6] bg-white cursor-pointer"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={fin.name}
                    onChange={(e) => updateFinish(idx, { name: e.target.value })}
                    placeholder="Назва оздоблення"
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-[#E4DFD6] rounded-md"
                  />
                  <input
                    type="number"
                    value={fin.priceDelta}
                    onChange={(e) =>
                      updateFinish(idx, { priceDelta: Number(e.target.value) || 0 })
                    }
                    placeholder="Різниця ціни (₴)"
                    title="Різниця ціни відносно базової (наприклад: 0, +2500 або -1500)"
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-[#E4DFD6] rounded-md tabular-nums"
                  />
                  <input
                    type="text"
                    value={fin.leadTime}
                    onChange={(e) => updateFinish(idx, { leadTime: e.target.value })}
                    placeholder="Термін"
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-[#E4DFD6] rounded-md"
                  />
                  <div className="sm:col-span-1 text-right">
                    <button
                      type="button"
                      disabled={form.finishes.length <= 1}
                      onClick={() => removeFinish(idx)}
                      aria-label="Прибрати варіант"
                      className="p-1.5 text-[#DC2626] disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F0ECE4]">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="px-4 py-2 text-xs font-medium text-[#524C45] hover:text-[#191816] cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="px-5 py-2.5 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Збереження...' : editingId === 'new' ? 'Створити виріб' : 'Зберегти зміни'}
            </button>
          </div>
        </form>
      )}

      {/* Product Catalog Table */}
      <div className="bg-white border border-[#E4DFD6] rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E4DFD6] text-xs font-medium text-[#6B635B]">
              <th className="py-3.5 px-4">Фото та назва</th>
              <th className="py-3.5 px-4">Категорія</th>
              <th className="py-3.5 px-4">Ціна</th>
              <th className="py-3.5 px-4">Наявність / Термін</th>
              <th className="py-3.5 px-4 text-right">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4] text-sm">
            {products.map((product) => {
              const isBase = defaultProductIds.includes(product.id);
              return (
                <tr key={product.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-12 h-10 object-cover rounded-sm bg-[#EFECE6] shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-[#191816]">{product.name}</div>
                        <div className="text-xs text-[#6B635B]">
                          {product.defaultWood} · {product.dimensions}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#524C45]">{product.categoryLabel}</td>
                  <td className="py-3 px-4 font-semibold text-[#191816] tabular-nums whitespace-nowrap">
                    {formatUAH(product.basePrice)}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span
                      className={`inline-block font-medium ${
                        product.inStock ? 'text-[#283D32]' : 'text-[#6B635B]'
                      }`}
                    >
                      {product.leadTime}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(product)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md cursor-pointer"
                    >
                      Редагувати
                    </button>
                    {isBase && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleResetDefault(product.id)}
                        title="Скинути базову модель до початкових параметрів"
                        className="px-2.5 py-1.5 text-xs text-[#6B635B] hover:text-[#191816] cursor-pointer"
                      >
                        Скинути
                      </button>
                    )}
                    {confirmDeleteId === product.id ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDelete(product.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#DC2626] rounded-md cursor-pointer"
                      >
                        Підтвердити
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(product.id)}
                        className="px-2.5 py-1.5 text-xs text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        Видалити
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
