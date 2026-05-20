import {
  CityAmbiguousError,
  CityNotFoundError,
  NovaPoshtaApiError,
  WarehouseNotFoundError,
} from '../errors';
import type { ParsedOrder } from '../orders/types';
import type { NovaPoshtaClient } from './client';
import type {
  NpCity,
  NpInternetDocumentResult,
  NpTrackingItem,
  NpWarehouse,
} from './types';

export interface SenderConfig {
  counterpartyRef: string;
  contactPersonRef: string;
  cityRef: string;
  warehouseRef: string;
  phone: string;
}

export interface CreateTtnRequest {
  order: ParsedOrder;
  sender: SenderConfig;
}

export interface CreateTtnResult {
  ttnNumber: string;
  ref: string;
  costOnSite?: number;
  estimatedDeliveryDate?: string;
  cityRef: string;
  warehouseRef: string;
  rawRequest: unknown;
  rawResponse: unknown;
}

export class NovaPoshtaService {
  constructor(private readonly client: NovaPoshtaClient) {}

  /**
   * Find a single city by user-entered name.
   * Throws CityAmbiguousError if multiple non-equal matches found.
   */
  async findCity(name: string): Promise<NpCity> {
    const candidates = await this.client.call<NpCity>(
      'Address',
      'searchSettlements',
      { CityName: name, Limit: 10 },
    );

    // searchSettlements returns a different shape — fallback to getCities for reliable Ref/Description.
    const cities = await this.client.call<NpCity>('Address', 'getCities', {
      FindByString: name,
      Limit: 20,
    });

    if (!cities.length) {
      // soak the unused variable to keep the helper, in case future code uses it
      void candidates;
      throw new CityNotFoundError({
        reason: `Місто "${name}" не знайдено у довіднику Нової Пошти.`,
        suggestion:
          'Перевір написання назви міста (наприклад "Одеса", "Київ", "Львів") і спробуй ще раз.',
      });
    }

    const normalized = name.trim().toLowerCase();
    const exact = cities.filter(
      (c) =>
        c.Description?.toLowerCase() === normalized ||
        c.DescriptionRu?.toLowerCase() === normalized,
    );

    if (exact.length === 1) return exact[0];
    if (exact.length > 1) return exact[0];

    // No exact match.
    if (cities.length === 1) return cities[0];

    const names = cities.slice(0, 5).map((c) => {
      const area = c.AreaDescription ? `, ${c.AreaDescription}` : '';
      return `${c.Description}${area}`;
    });
    throw new CityAmbiguousError({
      reason: `За запитом "${name}" знайдено кілька міст.`,
      suggestion:
        'Уточни назву (можна додати область). Знайдено:\n• ' + names.join('\n• '),
      candidates: names,
    });
  }

  async findWarehouse(cityRef: string, warehouseNumber: string): Promise<NpWarehouse> {
    const warehouses = await this.client.call<NpWarehouse>(
      'AddressGeneral',
      'getWarehouses',
      { CityRef: cityRef, WarehouseId: warehouseNumber },
    );

    const found = warehouses.find((w) => w.Number === warehouseNumber);
    if (found) return found;

    // Fallback: pull all warehouses for the city and try again.
    const all = await this.client.call<NpWarehouse>(
      'AddressGeneral',
      'getWarehouses',
      { CityRef: cityRef, Limit: 500 },
    );
    const exact = all.find((w) => w.Number === warehouseNumber);
    if (exact) return exact;

    throw new WarehouseNotFoundError({
      reason: `Відділення №${warehouseNumber} не знайдено у цьому місті.`,
      suggestion:
        'Перевір номер відділення на сайті Нової Пошти та вкажи коректний номер у полі "Отделение".',
    });
  }

  /**
   * Create or fetch a recipient (PrivatePerson Counterparty) + ContactPerson.
   * Returns refs needed for InternetDocument.save.
   */
  async createPrivateRecipient(params: {
    name: string;
    phone: string;
  }): Promise<{ counterpartyRef: string; contactRef: string }> {
    const [firstName, ...rest] = params.name.trim().split(/\s+/);
    const lastName = rest.join(' ') || firstName;

    const data = await this.client.call<{
      Ref: string;
      ContactPerson: { data: Array<{ Ref: string }> };
    }>('Counterparty', 'save', {
      FirstName: firstName,
      LastName: lastName,
      MiddleName: '',
      Phone: params.phone,
      Email: '',
      CounterpartyType: 'PrivatePerson',
      CounterpartyProperty: 'Recipient',
    });

    if (!data.length) {
      throw new NovaPoshtaApiError({
        reason: 'Не вдалося зберегти отримувача у Новій Пошті.',
        suggestion: 'Перевір ім\'я та телефон отримувача.',
        rawErrors: [],
        modelMethod: 'Counterparty.save',
      });
    }

    const first = data[0];
    const contactRef = first.ContactPerson?.data?.[0]?.Ref;
    if (!contactRef) {
      throw new NovaPoshtaApiError({
        reason: 'Нова Пошта не повернула контактну особу отримувача.',
        suggestion: 'Перевір телефон і спробуй ще раз.',
        rawErrors: [],
        modelMethod: 'Counterparty.save',
      });
    }

    return { counterpartyRef: first.Ref, contactRef };
  }

  /**
   * Create an InternetDocument (ТТН).
   */
  async createTtn(req: CreateTtnRequest): Promise<CreateTtnResult> {
    const { order, sender } = req;

    const city = await this.findCity(order.city);
    const warehouse = await this.findWarehouse(city.Ref, order.warehouse);

    const recipient = await this.createPrivateRecipient({
      name: order.name,
      phone: order.phone,
    });

    const payerType = order.payer; // 'Sender' | 'Recipient'
    const paymentMethod = 'Cash';
    const cargoType = 'Parcel';
    const serviceType = 'WarehouseWarehouse';

    const methodProperties: Record<string, unknown> = {
      PayerType: payerType,
      PaymentMethod: paymentMethod,
      CargoType: cargoType,
      Weight: order.weight.toString(),
      ServiceType: serviceType,
      SeatsAmount: '1',
      Description: order.description,
      Cost: Math.round(order.cost).toString(),
      CitySender: sender.cityRef,
      Sender: sender.counterpartyRef,
      SenderAddress: sender.warehouseRef,
      ContactSender: sender.contactPersonRef,
      SendersPhone: sender.phone,
      CityRecipient: city.Ref,
      Recipient: recipient.counterpartyRef,
      RecipientAddress: warehouse.Ref,
      ContactRecipient: recipient.contactRef,
      RecipientsPhone: order.phone,
      DateTime: formatDateDdMmYyyy(new Date()),
    };

    if (order.cashOnDelivery) {
      methodProperties.BackwardDeliveryData = [
        {
          PayerType: 'Recipient',
          CargoType: 'Money',
          RedeliveryString: Math.round(order.cost).toString(),
        },
      ];
    }

    const data = await this.client.call<NpInternetDocumentResult>(
      'InternetDocument',
      'save',
      methodProperties,
    );

    if (!data.length || !data[0].IntDocNumber) {
      throw new NovaPoshtaApiError({
        reason: 'Нова Пошта не повернула номер ТТН.',
        suggestion: 'Спробуй ще раз або перевір дані відправника у .env.',
        rawErrors: [],
        modelMethod: 'InternetDocument.save',
      });
    }

    const result = data[0];
    return {
      ttnNumber: result.IntDocNumber,
      ref: result.Ref,
      costOnSite: result.CostOnSite,
      estimatedDeliveryDate: result.EstimatedDeliveryDate,
      cityRef: city.Ref,
      warehouseRef: warehouse.Ref,
      rawRequest: methodProperties,
      rawResponse: result,
    };
  }

  async trackDocument(ttn: string, phone: string): Promise<NpTrackingItem | null> {
    const data = await this.client.call<NpTrackingItem>(
      'TrackingDocument',
      'getStatusDocuments',
      {
        Documents: [{ DocumentNumber: ttn, Phone: phone }],
      },
    );
    return data[0] ?? null;
  }
}

function formatDateDdMmYyyy(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}
