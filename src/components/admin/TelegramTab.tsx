import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, Save, Send, Trash2 } from 'lucide-react';
import {
  apiAdminClearTelegramSettings,
  apiAdminSaveTelegramSettings,
  apiAdminTestTelegramSettings,
  type TelegramSettingsResponse,
} from '../../api';

interface TelegramTabProps {
  token: string;
  initialSettings: TelegramSettingsResponse;
  onSettingsChanged: (next: TelegramSettingsResponse) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export function TelegramTab({
  token,
  initialSettings,
  onSettingsChanged,
  onNotify,
  onError,
}: TelegramTabProps) {
  const [settings, setSettings] = useState<TelegramSettingsResponse>(initialSettings);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [chatIdInput, setChatIdInput] = useState(initialSettings.chatId);
  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [showToken, setShowToken] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setSettings(initialSettings);
    setChatIdInput(initialSettings.chatId);
    setEnabled(initialSettings.enabled);
  }, [initialSettings]);

  const isConfigured = settings.hasBotToken && Boolean(settings.chatId);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError('');
    try {
      const saved = await apiAdminSaveTelegramSettings(token, {
        botToken: botTokenInput.trim() || undefined,
        chatId: chatIdInput.trim(),
        enabled,
      });
      setSettings(saved);
      setBotTokenInput('');
      onSettingsChanged(saved);
      onNotify('Налаштування Telegram-бота збережено');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося зберегти налаштування.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    onError('');
    try {
      await apiAdminTestTelegramSettings(token, {
        botToken: botTokenInput.trim() || undefined,
        chatId: chatIdInput.trim() || undefined,
      });
      onNotify('Тестове повідомлення надіслано в Telegram');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося надіслати тест.');
    } finally {
      setTesting(false);
    }
  }

  async function handleClear() {
    setSaving(true);
    onError('');
    try {
      const cleared = await apiAdminClearTelegramSettings(token);
      setSettings(cleared);
      setBotTokenInput('');
      setChatIdInput(cleared.chatId);
      setEnabled(cleared.enabled);
      setConfirmClear(false);
      onSettingsChanged(cleared);
      onNotify('Налаштування Telegram-бота очищено');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Не вдалося очистити налаштування.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-[#E4DFD6] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#191816]">Стан інтеграції</h2>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                isConfigured && settings.enabled
                  ? 'text-[#16A34A]'
                  : isConfigured
                    ? 'text-[#D97706]'
                    : 'text-[#6B635B]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {!isConfigured
                  ? 'Не налаштовано'
                  : settings.enabled
                    ? 'Активний'
                    : 'Вимкнено'}
              </span>
            </span>
          </div>

          <dl className="space-y-2.5 text-xs sm:text-sm pt-2 border-t border-[#F0ECE4]">
            <div className="flex justify-between gap-4">
              <dt className="text-[#6B635B]">Токен бота</dt>
              <dd className="font-mono text-xs text-[#191816]">
                {settings.hasBotToken ? settings.botTokenMasked : 'Не задано'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#6B635B]">ID користувача / чату</dt>
              <dd className="font-mono text-xs text-[#191816]">
                {settings.chatId || 'Не задано'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#6B635B]">Джерело</dt>
              <dd className="font-medium text-[#191816]">
                {settings.source === 'db'
                  ? 'Збережено в адмін-панелі'
                  : settings.source === 'env'
                    ? 'Змінні середовища (ENV)'
                    : 'Поки не вказано'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white border border-[#E4DFD6] rounded-lg p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#191816]">Як підключити за 1 хвилину</h3>
          <ol className="space-y-2 text-xs text-[#524C45] leading-relaxed list-decimal list-inside">
            <li>
              Відкрийте <span className="font-semibold text-[#191816]">@BotFather</span> у Telegram,
              створіть бота командою <code className="bg-[#FAF8F5] px-1 rounded">/newbot</code> і
              скопіюйте отриманий <span className="font-semibold text-[#191816]">Bot Token</span>.
            </li>
            <li>
              Дізнайтесь свій <span className="font-semibold text-[#191816]">Chat ID</span> (наприклад,
              через <span className="font-semibold text-[#191816]">@userinfobot</span> або ID групи з
              мінусом <code className="bg-[#FAF8F5] px-1 rounded">-100...</code>).
            </li>
            <li>
              Обовʼязково відкрийте вашого нового бота в Telegram і натисніть{' '}
              <code className="bg-[#FAF8F5] px-1 rounded">/start</code>, інакше бот не зможе
              першим надіслати вам сповіщення.
            </li>
          </ol>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white border border-[#E4DFD6] rounded-lg p-6 space-y-5"
      >
        <div className="space-y-1 border-b border-[#F0ECE4] pb-3">
          <h2 className="text-base font-semibold text-[#191816]">
            Налаштування сповіщень у Telegram
          </h2>
          <p className="text-xs text-[#6B635B]">
            Бот миттєво надсилатиме деталі нових замовлень з кошика та індивідуальних прорахунків.
          </p>
        </div>

        <label className="flex items-start gap-3 p-3.5 bg-[#FAF8F5] border border-[#E4DFD6] rounded-md cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#283D32]"
          />
          <div className="space-y-0.5">
            <div className="text-sm font-medium text-[#191816]">
              Увімкнути сповіщення в Telegram
            </div>
            <div className="text-xs text-[#6B635B]">
              Якщо вимкнено, замовлення зберігаються лише в адмін-панелі без повідомлень у бот.
            </div>
          </div>
        </label>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#191816]">
              Токен Telegram-бота (Bot Token) *
            </span>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                required={!settings.hasBotToken}
                placeholder={
                  settings.hasBotToken
                    ? `Збережено (${settings.botTokenMasked}) — залиште порожнім, щоб не змінювати`
                    : 'Наприклад: 1234567890:ABCdefGHIjklMNOpqrsTUVwxyz'
                }
                autoComplete="off"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32] font-mono"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={showToken ? 'Приховати токен' : 'Показати токен'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B635B] hover:text-[#191816] cursor-pointer"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {settings.hasBotToken && (
              <p className="text-[11px] text-[#6B635B]">
                Токен надійно зберігається на сервері і прихований після збереження. Введіть новий,
                лише якщо хочете замінити поточного бота.
              </p>
            )}
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#191816]">
              Telegram ID користувача або чату (Chat ID) *
            </span>
            <input
              type="text"
              required
              value={chatIdInput}
              onChange={(e) => setChatIdInput(e.target.value)}
              placeholder="Наприклад: 512345678 або -1001234567890"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E4DFD6] rounded-md focus:outline-none focus:border-[#283D32] font-mono"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0ECE4]">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving || testing}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Збереження...' : 'Зберегти'}</span>
            </button>

            <button
              type="button"
              disabled={saving || testing}
              onClick={() => void handleTest()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#191816] bg-[#FAF8F5] hover:bg-[#F2EFE9] border border-[#E4DFD6] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#283D32]" aria-hidden="true" />
              <span>{testing ? 'Надсилання...' : 'Надіслати тест'}</span>
            </button>
          </div>

          {settings.source === 'db' &&
            (confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleClear()}
                  className="px-3 py-2 text-xs font-medium text-white bg-[#DC2626] rounded-md cursor-pointer"
                >
                  Підтвердити
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-2 text-xs text-[#524C45] cursor-pointer"
                >
                  Скасувати
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Очистити</span>
              </button>
            ))}
        </div>
      </form>
    </div>
  );
}
