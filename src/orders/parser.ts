import type { OrderDraft } from './types';

/**
 * Synonyms map: lowercase field label (cyrillic/latin) -> canonical key.
 * Supports Russian, Ukrainian and English variants.
 */
const FIELD_ALIASES: Record<string, keyof OrderDraft> = {
  'имя': 'name',
  "ім'я": 'name',
  'имья': 'name',
  'фио': 'name',
  'клиент': 'name',
  'отримувач': 'name',
  'получатель': 'name',
  'name': 'name',

  'телефон': 'phone',
  'тел': 'phone',
  'phone': 'phone',
  'номер': 'phone',

  'город': 'city',
  'місто': 'city',
  'мiсто': 'city',
  'city': 'city',

  'отделение': 'warehouse',
  'відділення': 'warehouse',
  'вiддiлення': 'warehouse',
  'склад': 'warehouse',
  'warehouse': 'warehouse',
  'branch': 'warehouse',

  'товар': 'description',
  'описание': 'description',
  'опис': 'description',
  'description': 'description',

  'цена': 'cost',
  'ціна': 'cost',
  'цiна': 'cost',
  'стоимость': 'cost',
  'вартість': 'cost',
  'cost': 'cost',
  'price': 'cost',

  'вес': 'weight',
  'вага': 'weight',
  'weight': 'weight',

  'оплата': 'payer',
  'платник': 'payer',
  'payer': 'payer',

  'наложка': 'cashOnDelivery',
  'наложений': 'cashOnDelivery',
  'наложений платіж': 'cashOnDelivery',
  'наложенный платеж': 'cashOnDelivery',
  'нп': 'cashOnDelivery',
  'cod': 'cashOnDelivery',
  'cash_on_delivery': 'cashOnDelivery',
};

/**
 * Parses a free-text order message into an OrderDraft.
 * Strips a leading /ttn (and optional @botname) line.
 * Splits by lines and by "key: value" pairs.
 */
export function parseOrderText(text: string): OrderDraft {
  const draft: OrderDraft = {};
  const cleaned = stripCommandPrefix(text);

  for (const line of cleaned.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const sepIndex = findSeparator(trimmed);
    if (sepIndex < 0) continue;

    const rawKey = trimmed.slice(0, sepIndex).trim().toLowerCase();
    const value = trimmed.slice(sepIndex + 1).trim();
    if (!value) continue;

    const canonical = FIELD_ALIASES[rawKey];
    if (!canonical) continue;

    if (draft[canonical] === undefined) {
      draft[canonical] = value;
    }
  }

  return draft;
}

function stripCommandPrefix(text: string): string {
  // Remove leading /ttn or /ttn@botname token, keep the rest.
  return text.replace(/^\s*\/ttn(?:@\w+)?\s*/i, '');
}

function findSeparator(line: string): number {
  const colon = line.indexOf(':');
  const equals = line.indexOf('=');
  if (colon < 0) return equals;
  if (equals < 0) return colon;
  return Math.min(colon, equals);
}

/** Parse "оплата" string into 'Sender' | 'Recipient' | null */
export function parsePayer(raw: string | undefined): 'Sender' | 'Recipient' | null {
  if (!raw) return null;
  const v = raw.toLowerCase().trim();
  if (['получатель', 'отримувач', 'recipient', 'клиент', 'клієнт'].includes(v)) {
    return 'Recipient';
  }
  if (['отправитель', 'відправник', 'вiдправник', 'sender', 'я', 'магазин'].includes(v)) {
    return 'Sender';
  }
  return null;
}

/** Parse boolean-ish string. */
export function parseBool(raw: string | undefined): boolean | null {
  if (!raw) return null;
  const v = raw.toLowerCase().trim();
  if (['да', 'так', 'yes', 'y', 'true', '1', '+'].includes(v)) return true;
  if (['нет', 'ні', 'нi', 'no', 'n', 'false', '0', '-'].includes(v)) return false;
  return null;
}

/** Parse numeric like "2500", "2 500", "2500.50", "1,2". */
export function parseNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Extract warehouse number (digits) from string like "5", "№5", "Отделение №5". */
export function parseWarehouseNumber(raw: string | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/\d+/);
  return m ? m[0] : null;
}
