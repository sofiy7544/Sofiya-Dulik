import { ValidationError } from '../errors';
import { normalizeUaPhone } from '../utils/phone';
import {
  parseBool,
  parseNumber,
  parsePayer,
  parseWarehouseNumber,
} from './parser';
import type { OrderDraft, ParsedOrder } from './types';

const REQUIRED_FIELDS: Array<{
  key: keyof OrderDraft;
  label: string;
  example: string;
}> = [
  { key: 'name', label: 'Имя', example: 'Иван Петров' },
  { key: 'phone', label: 'Телефон', example: '0991234567' },
  { key: 'city', label: 'Город', example: 'Одесса' },
  { key: 'warehouse', label: 'Отделение', example: '5' },
  { key: 'description', label: 'Товар', example: 'Stanley 1.2L White' },
  { key: 'cost', label: 'Цена', example: '2500' },
  { key: 'weight', label: 'Вес', example: '1' },
  { key: 'payer', label: 'Оплата', example: 'получатель' },
  { key: 'cashOnDelivery', label: 'Наложка', example: 'да' },
];

export interface ValidationResult {
  ok: boolean;
  order?: ParsedOrder;
  missing: string[];
  invalid: Array<{ field: string; message: string }>;
}

export function validateDraft(draft: OrderDraft): ValidationResult {
  const missing: string[] = [];
  const invalid: Array<{ field: string; message: string }> = [];

  for (const f of REQUIRED_FIELDS) {
    const v = draft[f.key];
    if (!v || v.trim().length === 0) {
      missing.push(`${f.label} (например: ${f.example})`);
    }
  }
  if (missing.length > 0) {
    return { ok: false, missing, invalid };
  }

  const phone = normalizeUaPhone(draft.phone!);
  if (!phone) {
    invalid.push({
      field: 'Телефон',
      message: 'неправильний формат, очікується український мобільний номер',
    });
  }

  const cost = parseNumber(draft.cost);
  if (cost === null || cost <= 0) {
    invalid.push({ field: 'Цена', message: 'має бути додатним числом, наприклад 2500' });
  }

  const weight = parseNumber(draft.weight);
  if (weight === null || weight <= 0) {
    invalid.push({ field: 'Вес', message: 'має бути додатним числом, наприклад 1 або 0.5' });
  }

  const payer = parsePayer(draft.payer);
  if (!payer) {
    invalid.push({
      field: 'Оплата',
      message: 'допустимі значення: "отправитель" або "получатель"',
    });
  }

  const cod = parseBool(draft.cashOnDelivery);
  if (cod === null) {
    invalid.push({
      field: 'Наложка',
      message: 'допустимі значення: "да" / "нет" (так / ні)',
    });
  }

  const warehouseNum = parseWarehouseNumber(draft.warehouse);
  if (!warehouseNum) {
    invalid.push({
      field: 'Отделение',
      message: 'має містити номер відділення, наприклад 5',
    });
  }

  if (invalid.length > 0) {
    return { ok: false, missing, invalid };
  }

  return {
    ok: true,
    missing,
    invalid,
    order: {
      name: draft.name!.trim(),
      phone: phone!,
      city: draft.city!.trim(),
      warehouse: warehouseNum!,
      description: draft.description!.trim(),
      cost: cost!,
      weight: weight!,
      payer: payer!,
      cashOnDelivery: cod!,
    },
  };
}

export function buildValidationError(result: ValidationResult): ValidationError {
  const parts: string[] = [];
  if (result.missing.length > 0) {
    parts.push('Не вистачає полів:\n• ' + result.missing.join('\n• '));
  }
  if (result.invalid.length > 0) {
    parts.push(
      'Невірні значення:\n• ' +
        result.invalid.map((i) => `${i.field}: ${i.message}`).join('\n• '),
    );
  }
  return new ValidationError({
    reason: 'Заповніть замовлення коректно.',
    suggestion: parts.join('\n\n'),
  });
}
