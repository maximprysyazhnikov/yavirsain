import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, RotateCcw, Save } from 'lucide-react';
import type { SiteContent } from '../../data/siteContent';
import {
  apiAdminResetSiteContent,
  apiAdminSaveSiteContent,
  apiAdminUploadImage,
} from '../../api';

interface SiteTextsTabProps {
  token: string;
  initialContent: SiteContent;
  onContentChanged: (next: SiteContent) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export function SiteTextsTab({
  token,
  initialContent,
  onContentChanged,
  onNotify,
  onError,
}: SiteTextsTabProps) {
  const [draft, setDraft] = useState<SiteContent>(initialContent);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDraft(initialContent);
  }, [initialContent]);

  function setField<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function handleHeroUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingHero(true);
    onError('');
    try {
      const url = await apiAdminUploadImage(token, file);
      setField('heroImage', url);
      onNotify('Головне фото завантажено (натисніть «Зберегти всі тексти»)');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося завантажити фото.');
    } finally {
      setUploadingHero(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError('');
    try {
      const saved = await apiAdminSaveSiteContent(token, draft);
      setDraft(saved);
      onContentChanged(saved);
      onNotify('Усі тексти та налаштування сайту збережено');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося зберегти тексти.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setSaving(true);
    onError('');
    try {
      const reset = await apiAdminResetSiteContent(token);
      setDraft(reset);
      onContentChanged(reset);
      setConfirmReset(false);
      onNotify('Відновлено стандартні тексти майстерні');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося скинути тексти.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E4DFD6] rounded-lg p-4 sticky top-20 z-20 shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-[#191816]">
            Редактор текстів та налаштувань сайту
          </h2>
          <p className="text-xs text-[#6B635B]">
            Зміни відображаються на вітрині одразу після збереження.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleReset()}
                className="px-3 py-2 text-xs font-medium text-white bg-[#DC2626] rounded-md cursor-pointer"
              >
                Підтвердити скидання
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-2 text-xs text-[#524C45] cursor-pointer"
              >
                Скасувати
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#524C45] border border-[#E4DFD6] hover:bg-[#FAF8F5] rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Скинути до стандартних</span>
            </button>
          )}

          <button
            type="submit"
            disabled={saving || uploadingHero}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Збереження...' : 'Зберегти всі тексти'}</span>
          </button>
        </div>
      </div>

      {/* 1. Brand & Navigation */}
      <section className="bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#191816] border-b border-[#F0ECE4] pb-2">
          1. Бренд і верхнє меню
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Назва майстерні (логотип)</span>
            <input
              type="text"
              value={draft.brandName}
              onChange={(e) => setField('brandName', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Короткий опис бренду</span>
            <input
              type="text"
              value={draft.brandSubtitle}
              onChange={(e) => setField('brandSubtitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Кнопка кошика</span>
            <input
              type="text"
              value={draft.cartButtonLabel}
              onChange={(e) => setField('cartButtonLabel', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Пункт меню 1</span>
            <input
              type="text"
              value={draft.navCollection}
              onChange={(e) => setField('navCollection', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Пункт меню 2</span>
            <input
              type="text"
              value={draft.navCraft}
              onChange={(e) => setField('navCraft', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Пункт меню 3</span>
            <input
              type="text"
              value={draft.navMaterials}
              onChange={(e) => setField('navMaterials', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Пункт меню 4</span>
            <input
              type="text"
              value={draft.navCustomOrder}
              onChange={(e) => setField('navCustomOrder', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>
      </section>

      {/* 2. Hero Block */}
      <section className="bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#191816] border-b border-[#F0ECE4] pb-2">
          2. Головний екран (перший блок)
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#6B635B]">Надзаголовок (локація / майстерня)</span>
              <input
                type="text"
                value={draft.heroEyebrow}
                onChange={(e) => setField('heroEyebrow', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#6B635B]">Головний заголовок (H1)</span>
              <input
                type="text"
                value={draft.heroTitle}
                onChange={(e) => setField('heroTitle', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#6B635B]">Опис під заголовком</span>
              <textarea
                rows={3}
                value={draft.heroSubtitle}
                onChange={(e) => setField('heroSubtitle', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#6B635B]">Основна кнопка</span>
                <input
                  type="text"
                  value={draft.heroPrimaryCta}
                  onChange={(e) => setField('heroPrimaryCta', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#6B635B]">Другорядна кнопка</span>
                <input
                  type="text"
                  value={draft.heroSecondaryCta}
                  onChange={(e) => setField('heroSecondaryCta', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
                />
              </label>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E4DFD6] bg-[#EFECE6]">
              <img
                src={draft.heroImage}
                alt="Головне фото"
                className="w-full h-full object-cover"
              />
            </div>
            <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#191816] bg-[#FAF8F5] hover:bg-[#F2EFE9] border border-[#E4DFD6] rounded-md cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#283D32]" aria-hidden="true" />
              <span>{uploadingHero ? 'Завантаження...' : 'Змінити головне фото'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingHero}
                onChange={(e) => void handleHeroUpload(e)}
                className="sr-only"
              />
            </label>
            <input
              type="text"
              value={draft.heroImage}
              onChange={(e) => setField('heroImage', e.target.value)}
              placeholder="/uploads/... або https://..."
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </div>
        </div>
      </section>

      {/* 3. Workshop Facts */}
      <section className="bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#191816] border-b border-[#F0ECE4] pb-2">
          3. 4 переваги / факти під головним блоком
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {draft.facts.map((fact, idx) => (
            <div
              key={idx}
              className="p-3.5 bg-[#FAF8F5] border border-[#E4DFD6] rounded-md space-y-2"
            >
              <input
                type="text"
                value={fact.metric}
                onChange={(e) => {
                  const next = [...draft.facts];
                  next[idx] = { ...next[idx], metric: e.target.value };
                  setField('facts', next);
                }}
                placeholder="Заголовок факту"
                className="w-full px-3 py-1.5 text-sm font-semibold bg-white border border-[#E4DFD6] rounded-md"
              />
              <input
                type="text"
                value={fact.label}
                onChange={(e) => {
                  const next = [...draft.facts];
                  next[idx] = { ...next[idx], label: e.target.value };
                  setField('facts', next);
                }}
                placeholder="Коротке пояснення"
                className="w-full px-3 py-1.5 text-xs bg-white border border-[#E4DFD6] rounded-md"
              />
            </div>
          ))}
        </div>
      </section>

      {/* 4. Collection & Bespoke Card */}
      <section className="bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#191816] border-b border-[#F0ECE4] pb-2">
          4. Секція колекції та картка індивідуального проєкту
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Надзаголовок каталогу</span>
            <input
              type="text"
              value={draft.collectionEyebrow}
              onChange={(e) => setField('collectionEyebrow', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Заголовок каталогу</span>
            <input
              type="text"
              value={draft.collectionTitle}
              onChange={(e) => setField('collectionTitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Назва індивідуальної картки</span>
            <input
              type="text"
              value={draft.bespokeCardTitle}
              onChange={(e) => setField('bespokeCardTitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Мітка терміну на картці</span>
            <input
              type="text"
              value={draft.bespokeCardBadge}
              onChange={(e) => setField('bespokeCardBadge', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-[#6B635B]">Опис на картці індивідуального проєкту</span>
            <input
              type="text"
              value={draft.bespokeCardDescription}
              onChange={(e) => setField('bespokeCardDescription', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Нижній підпис картки</span>
            <input
              type="text"
              value={draft.bespokeCardFootnote}
              onChange={(e) => setField('bespokeCardFootnote', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Кнопка на картці</span>
            <input
              type="text"
              value={draft.bespokeCardCta}
              onChange={(e) => setField('bespokeCardCta', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>
      </section>

      {/* 5. Craft, Steps & Testimonial */}
      <section className="bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#191816] border-b border-[#F0ECE4] pb-2">
          5. Майстерня, технологія та відгук клієнта
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Надзаголовок секції майстерні</span>
            <input
              type="text"
              value={draft.craftEyebrow}
              onChange={(e) => setField('craftEyebrow', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Заголовок майстерні</span>
            <input
              type="text"
              value={draft.craftTitle}
              onChange={(e) => setField('craftTitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-[#6B635B]">Абзац про майстерню</span>
            <textarea
              rows={2}
              value={draft.craftSubtitle}
              onChange={(e) => setField('craftSubtitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>

        <div className="space-y-3 pt-2">
          <span className="text-xs font-medium text-[#191816] block">3 етапи виробництва</span>
          {draft.craftSteps.map((step, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            >
              <input
                type="text"
                value={step.number}
                onChange={(e) => {
                  const next = [...draft.craftSteps];
                  next[idx] = { ...next[idx], number: e.target.value };
                  setField('craftSteps', next);
                }}
                className="sm:col-span-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#E4DFD6] rounded-md"
              />
              <input
                type="text"
                value={step.title}
                onChange={(e) => {
                  const next = [...draft.craftSteps];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setField('craftSteps', next);
                }}
                className="sm:col-span-4 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E4DFD6] rounded-md"
              />
              <input
                type="text"
                value={step.description}
                onChange={(e) => {
                  const next = [...draft.craftSteps];
                  next[idx] = { ...next[idx], description: e.target.value };
                  setField('craftSteps', next);
                }}
                className="sm:col-span-7 px-2.5 py-1.5 text-xs bg-white border border-[#E4DFD6] rounded-md"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F0ECE4]">
          <label className="block space-y-1 sm:col-span-3">
            <span className="text-xs text-[#6B635B]">Цитата відгуку клієнта</span>
            <textarea
              rows={2}
              value={draft.testimonialQuote}
              onChange={(e) => setField('testimonialQuote', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Автор відгуку</span>
            <input
              type="text"
              value={draft.testimonialAuthor}
              onChange={(e) => setField('testimonialAuthor', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Місто / статус</span>
            <input
              type="text"
              value={draft.testimonialRole}
              onChange={(e) => setField('testimonialRole', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Замовлений виріб</span>
            <input
              type="text"
              value={draft.testimonialPiece}
              onChange={(e) => setField('testimonialPiece', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F0ECE4]">
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Надзаголовок порід дерева</span>
            <input
              type="text"
              value={draft.materialsEyebrow}
              onChange={(e) => setField('materialsEyebrow', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Заголовок порід дерева</span>
            <input
              type="text"
              value={draft.materialsTitle}
              onChange={(e) => setField('materialsTitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>
      </section>

      {/* 6. Custom Order, Delivery & Footer */}
      <section className="bg-white border border-[#E4DFD6] rounded-lg p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#191816] border-b border-[#F0ECE4] pb-2">
          6. Індивідуальні проєкти, доставка та контакти у футері
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Надзаголовок секції «Під замовлення»</span>
            <input
              type="text"
              value={draft.customEyebrow}
              onChange={(e) => setField('customEyebrow', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Заголовок «Під замовлення»</span>
            <input
              type="text"
              value={draft.customTitle}
              onChange={(e) => setField('customTitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-[#6B635B]">Опис калькулятора</span>
            <textarea
              rows={2}
              value={draft.customSubtitle}
              onChange={(e) => setField('customSubtitle', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Примітка терміну під розрахунком</span>
            <input
              type="text"
              value={draft.customEstimateNote}
              onChange={(e) => setField('customEstimateNote', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Текст кнопки заявки</span>
            <input
              type="text"
              value={draft.customSubmitLabel}
              onChange={(e) => setField('customSubmitLabel', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#F0ECE4]">
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Поріг безкоштовної доставки (₴)</span>
            <input
              type="number"
              min={0}
              value={draft.freeDeliveryThreshold}
              onChange={(e) =>
                setField('freeDeliveryThreshold', Number(e.target.value) || 0)
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Вартість доставки (₴)</span>
            <input
              type="number"
              min={0}
              value={draft.deliveryFee}
              onChange={(e) => setField('deliveryFee', Number(e.target.value) || 0)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Примітка про гарантію в картці</span>
            <input
              type="text"
              value={draft.warrantyNote}
              onChange={(e) => setField('warrantyNote', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#F0ECE4]">
          <label className="block space-y-1 sm:col-span-3">
            <span className="text-xs text-[#6B635B]">Адреса, графік роботи та пошта у футері</span>
            <input
              type="text"
              value={draft.footerAddress}
              onChange={(e) => setField('footerAddress', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Посилання трекінгу у футері</span>
            <input
              type="text"
              value={draft.footerTrackLabel}
              onChange={(e) => setField('footerTrackLabel', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#6B635B]">Посилання адмін-панелі у футері</span>
            <input
              type="text"
              value={draft.footerAdminLabel}
              onChange={(e) => setField('footerAdminLabel', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md"
            />
          </label>
        </div>
      </section>
    </form>
  );
}
