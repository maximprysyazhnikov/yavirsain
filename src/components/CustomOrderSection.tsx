import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { formatUAH } from '../data/furniture';
import type { SiteContent } from '../data/siteContent';
import { createCustomOrder } from '../api';

interface CustomOrderSectionProps {
  siteContent: SiteContent;
}

const FURNITURE_TYPES = [
  { id: 'dining-table', label: 'Обідній або робочий стіл', baseEstimate: 36000 },
  { id: 'credenza', label: 'Комод, тумба під ТВ або стелаж', baseEstimate: 42000 },
  { id: 'bed', label: 'Ліжко з масиву', baseEstimate: 39000 },
  { id: 'bench-chair', label: 'Лава, стільці або крісла', baseEstimate: 18000 },
];

const WOOD_MULTIPLIERS = [
  { id: 'oak', label: 'Дуб карпатський', factor: 1 },
  { id: 'ash', label: 'Ясен світлий', factor: 0.92 },
  { id: 'cherry', label: 'Черешня європейська', factor: 1.05 },
  { id: 'walnut', label: 'Американський горіх', factor: 1.24 },
];

export function CustomOrderSection({ siteContent }: CustomOrderSectionProps) {
  const [typeId, setTypeId] = useState(FURNITURE_TYPES[0].id);
  const [woodId, setWoodId] = useState(WOOD_MULTIPLIERS[0].id);
  const [widthCm, setWidthCm] = useState('200');
  const [depthCm, setDepthCm] = useState('95');
  const [heightCm, setHeightCm] = useState('75');
  const [notes, setNotes] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

  const selectedType = FURNITURE_TYPES.find((t) => t.id === typeId) ?? FURNITURE_TYPES[0];
  const selectedWood = WOOD_MULTIPLIERS.find((w) => w.id === woodId) ?? WOOD_MULTIPLIERS[0];

  const widthNum = Math.max(40, Math.min(400, Number(widthCm) || 160));
  const sizeRatio = widthNum / 180;
  const estimateMin =
    Math.round((selectedType.baseEstimate * selectedWood.factor * (0.75 + sizeRatio * 0.25)) / 500) * 500;
  const estimateMax = Math.round((estimateMin * 1.18) / 500) * 500;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    setError('');
    setSubmitting(true);

    try {
      const saved = await createCustomOrder({
        typeId,
        woodId,
        widthCm: Number(widthCm) || 200,
        depthCm: Number(depthCm) || 95,
        heightCm: Number(heightCm) || 75,
        notes,
        contactName,
        contactPhone,
      });
      setSubmittedTicket(saved.ticketNumber);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося зберегти заявку. Спробуйте ще раз.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="custom-order" className="py-16 sm:py-24 border-t border-[#E4DFD6] bg-[#F9F8F6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left editorial intro */}
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-medium text-[#6B635B]">{siteContent.customEyebrow}</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#191816] text-balance leading-tight">
              {siteContent.customTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#524C45] leading-relaxed">
              {siteContent.customSubtitle}
            </p>

            <div className="bg-white border border-[#E4DFD6] rounded-lg p-5 space-y-2">
              <span className="text-xs text-[#6B635B]">Попередній розрахунок вартості</span>
              <div className="text-xl sm:text-2xl font-semibold text-[#191816] tabular-nums">
                {formatUAH(estimateMin)} – {formatUAH(estimateMax)}
              </div>
              <p className="text-xs text-[#6B635B] tabular-nums">
                {selectedType.label} · {selectedWood.label} · {widthCm || '—'} × {depthCm || '—'} ×{' '}
                {heightCm || '—'} см · {siteContent.customEstimateNote}
              </p>
            </div>
          </div>

          {/* Right Form */}
          <div className="lg:col-span-7 bg-white border border-[#E4DFD6] rounded-xl p-6 sm:p-8">
            {submittedTicket ? (
              <div className="py-8 space-y-4">
                <div className="flex items-center gap-2.5 text-[#283D32]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-base font-semibold">
                    Заявку #{submittedTicket} збережено в базі майстерні
                  </span>
                </div>
                <p className="text-sm text-[#524C45] leading-relaxed">
                  Дякуємо, {contactName}. Майстер перегляне габарити ({widthCm} × {depthCm} ×{' '}
                  {heightCm} см, {selectedWood.label}) та звʼяжеться за номером{' '}
                  <span className="font-medium text-[#191816] tabular-nums">{contactPhone}</span>{' '}
                  з точним кошторисом.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedTicket(null);
                    setNotes('');
                  }}
                  className="px-4 py-2 text-sm font-medium text-[#191816] border border-[#E4DFD6] hover:bg-[#FAF8F5] rounded-md transition-colors cursor-pointer"
                >
                  Створити ще одну заявку
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Тип виробу</span>
                    <select
                      value={typeId}
                      onChange={(e) => setTypeId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                    >
                      {FURNITURE_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Порода дерева</span>
                    <select
                      value={woodId}
                      onChange={(e) => setWoodId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                    >
                      {WOOD_MULTIPLIERS.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Довжина (см)</span>
                    <input
                      type="number"
                      min={20}
                      max={600}
                      value={widthCm}
                      onChange={(e) => setWidthCm(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Глибина (см)</span>
                    <input
                      type="number"
                      min={20}
                      max={300}
                      value={depthCm}
                      onChange={(e) => setDepthCm(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Висота (см)</span>
                    <input
                      type="number"
                      min={20}
                      max={350}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#191816]">
                    Коментар або деталі інтерʼєру
                  </span>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Наприклад: потрібна фаска 45°, отвір під кабелі або вибір тону олії під паркет..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Ваше імʼя *</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Ірина Савченко"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#191816]">Телефон або Telegram *</span>
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={64}
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+380 50 000 00 00"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md tabular-nums focus:outline-none focus:border-[#283D32]"
                    />
                  </label>
                </div>

                {error && (
                  <p className="text-xs text-red-700 font-medium" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md transition-colors cursor-pointer min-h-[44px]"
                >
                  {submitting ? 'Надсилання...' : siteContent.customSubmitLabel}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
