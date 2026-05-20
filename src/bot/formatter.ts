import type { Ttn } from '@prisma/client';
import type { ParsedOrder } from '../orders/types';

export interface SuccessFormatInput {
  order: ParsedOrder;
  ttnNumber: string;
  warehouseDescription?: string;
  mock?: boolean;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatSuccess(input: SuccessFormatInput): string {
  const { order, ttnNumber, warehouseDescription, mock } = input;
  const warehouseLine = warehouseDescription
    ? `${warehouseDescription} (№${order.warehouse})`
    : `№${order.warehouse}`;

  return [
    mock ? '✅ <b>ТТН создана (TEST / MOCK — реальной отправки нет)</b>' : '✅ <b>ТТН создана</b>',
    '',
    `<b>Клиент:</b> ${escapeHtml(order.name)}`,
    `<b>Телефон:</b> ${escapeHtml(formatPhoneForDisplay(order.phone))}`,
    `<b>Город:</b> ${escapeHtml(order.city)}`,
    `<b>Отделение:</b> ${escapeHtml(warehouseLine)}`,
    `<b>Товар:</b> ${escapeHtml(order.description)}`,
    `<b>Стоимость:</b> ${order.cost} грн`,
    '',
    `📦 <b>ТТН:</b> <code>${escapeHtml(ttnNumber)}</code>`,
    `🔗 Отследить: https://tracking.novaposhta.ua/#/uk/search/${encodeURIComponent(ttnNumber)}`,
  ].join('\n');
}

export function formatError(payload: { reason: string; suggestion: string }): string {
  return [
    '❌ <b>Не удалось создать ТТН</b>',
    '',
    '<b>Причина:</b>',
    escapeHtml(payload.reason),
    '',
    '<b>Что исправить:</b>',
    escapeHtml(payload.suggestion),
  ].join('\n');
}

export function formatLast(ttns: Ttn[]): string {
  if (ttns.length === 0) {
    return 'История пуста — пока ни одной ТТН не создано.';
  }
  const lines = ttns.map((t, i) => {
    const created = t.createdAt.toISOString().replace('T', ' ').slice(0, 16);
    return [
      `${i + 1}. <code>${escapeHtml(t.ttnNumber)}</code> — ${escapeHtml(t.recipientName)}`,
      `   ${escapeHtml(t.cityName)}, №${escapeHtml(t.warehouseNumber)} • ${t.cost.toString()} грн • ${created} UTC`,
    ].join('\n');
  });
  return '📋 <b>Последние ТТН:</b>\n\n' + lines.join('\n\n');
}

export function formatHelp(): string {
  return [
    '<b>Как создать ТТН</b>',
    '',
    'Отправь в группу сообщение по шаблону:',
    '',
    '<pre>/ttn',
    'Имя: Иван Петров',
    'Телефон: 0991234567',
    'Город: Одесса',
    'Отделение: 5',
    'Товар: Stanley 1.2L White',
    'Цена: 2500',
    'Вес: 1',
    'Оплата: получатель',
    'Наложка: да</pre>',
    '',
    '<b>Доступные команды:</b>',
    '/ttn — создать ТТН (формат выше)',
    '/last — показать последние 5 ТТН',
    '/status &lt;номер_ттн&gt; — проверить статус',
    '/help — это сообщение',
  ].join('\n');
}

export function formatStart(): string {
  return [
    '👋 Привет! Я создаю ТТН Новой Почты по тексту заказа.',
    '',
    formatHelp(),
  ].join('\n');
}

export function formatStatus(item: {
  Number: string;
  Status: string;
  CitySender?: string;
  CityRecipient?: string;
  ScheduledDeliveryDate?: string;
  ActualDeliveryDate?: string;
  WarehouseRecipient?: string;
}): string {
  const lines = [
    `📦 <b>ТТН:</b> <code>${escapeHtml(item.Number)}</code>`,
    `<b>Статус:</b> ${escapeHtml(item.Status)}`,
  ];
  if (item.CitySender || item.CityRecipient) {
    lines.push(
      `<b>Маршрут:</b> ${escapeHtml(item.CitySender ?? '?')} → ${escapeHtml(item.CityRecipient ?? '?')}`,
    );
  }
  if (item.WarehouseRecipient) {
    lines.push(`<b>Отделение получателя:</b> ${escapeHtml(item.WarehouseRecipient)}`);
  }
  if (item.ScheduledDeliveryDate) {
    lines.push(`<b>Плановая дата:</b> ${escapeHtml(item.ScheduledDeliveryDate)}`);
  }
  if (item.ActualDeliveryDate) {
    lines.push(`<b>Фактическая дата:</b> ${escapeHtml(item.ActualDeliveryDate)}`);
  }
  return lines.join('\n');
}

function formatPhoneForDisplay(phone: string): string {
  // 380XXXXXXXXX → +380 XX XXX XX XX
  if (/^380\d{9}$/.test(phone)) {
    return `+380 ${phone.slice(3, 5)} ${phone.slice(5, 8)} ${phone.slice(8, 10)} ${phone.slice(10, 12)}`;
  }
  return phone;
}
