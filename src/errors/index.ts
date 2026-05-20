/**
 * Typed errors with human-readable Ukrainian messages
 * suitable for sending to a Telegram chat.
 */

export type ErrorPayload = {
  reason: string;
  suggestion: string;
};

export class AppError extends Error {
  public readonly reason: string;
  public readonly suggestion: string;

  constructor(payload: ErrorPayload) {
    super(payload.reason);
    this.name = this.constructor.name;
    this.reason = payload.reason;
    this.suggestion = payload.suggestion;
  }

  toHuman(): ErrorPayload {
    return { reason: this.reason, suggestion: this.suggestion };
  }
}

export class ValidationError extends AppError {}
export class CityNotFoundError extends AppError {}
export class CityAmbiguousError extends AppError {
  public readonly candidates: string[];
  constructor(payload: ErrorPayload & { candidates: string[] }) {
    super(payload);
    this.candidates = payload.candidates;
  }
}
export class WarehouseNotFoundError extends AppError {}
export class NovaPoshtaApiError extends AppError {
  public readonly rawErrors: unknown[];
  public readonly modelMethod: string;
  constructor(payload: ErrorPayload & { rawErrors: unknown[]; modelMethod: string }) {
    super(payload);
    this.rawErrors = payload.rawErrors;
    this.modelMethod = payload.modelMethod;
  }
}
export class NetworkError extends AppError {}
export class DuplicateOrderError extends AppError {
  public readonly existingTtn: string;
  constructor(payload: ErrorPayload & { existingTtn: string }) {
    super(payload);
    this.existingTtn = payload.existingTtn;
  }
}

/**
 * Translate raw Nova Poshta error strings into a human suggestion.
 * NP returns messages mostly in Ukrainian/Russian — we still add hints.
 */
export function explainNpError(rawErrors: string[]): ErrorPayload {
  const joined = rawErrors.join(' | ').toLowerCase();

  if (joined.includes('apikey')) {
    return {
      reason: 'Невірний або відсутній API-ключ Нової Пошти.',
      suggestion: 'Перевір змінну NOVA_POSHTA_API_KEY у .env і перезапусти бота.',
    };
  }
  if (joined.includes('citysender') || joined.includes('citysenderref')) {
    return {
      reason: 'Невірний CityRef відправника.',
      suggestion: 'Перевір NP_SENDER_CITY_REF у .env.',
    };
  }
  if (joined.includes('senderwarehouseindex') || joined.includes('sender') && joined.includes('warehouse')) {
    return {
      reason: 'Невірне відділення відправника.',
      suggestion: 'Перевір NP_SENDER_WAREHOUSE_REF у .env.',
    };
  }
  if (joined.includes('recipientwarehouseindex') || joined.includes('recipient') && joined.includes('warehouse')) {
    return {
      reason: 'Невірне відділення отримувача.',
      suggestion: 'Уточни номер відділення в полі "Отделение".',
    };
  }
  if (joined.includes('phone')) {
    return {
      reason: 'Невірний номер телефону отримувача.',
      suggestion: 'Перевір поле "Телефон" — формат 0XXXXXXXXX або 380XXXXXXXXX.',
    };
  }
  if (joined.includes('weight')) {
    return {
      reason: 'Невірна вага посилки.',
      suggestion: 'Вкажи "Вес" у кілограмах, наприклад: Вес: 1 або Вес: 0.5.',
    };
  }
  if (joined.includes('cost')) {
    return {
      reason: 'Невірна оголошена вартість.',
      suggestion: 'Поле "Цена" має бути цілим числом гривень, наприклад: Цена: 2500.',
    };
  }
  if (joined.includes('description')) {
    return {
      reason: 'Опис відправлення некоректний.',
      suggestion: 'Заповни поле "Товар" коротким описом, наприклад: Stanley 1.2L White.',
    };
  }
  if (joined.includes('payer')) {
    return {
      reason: 'Невірний платник.',
      suggestion: 'Поле "Оплата" має бути "отправитель" або "получатель".',
    };
  }

  return {
    reason: rawErrors.join('; ') || 'Невідома помилка Нової Пошти.',
    suggestion: 'Перевір дані замовлення та спробуй ще раз. Якщо помилка повторюється — зверни увагу на повідомлення вище.',
  };
}
