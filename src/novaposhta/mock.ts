/**
 * Mock responses for Nova Poshta API.
 * Returned shapes match what NovaPoshtaService expects from the real API.
 * Activated by NOVA_POSHTA_MOCK=true — no real TTNs are created.
 */

export interface MockResult<T> {
  data: T[];
}

export function generateMockNpResponse(
  modelName: string,
  calledMethod: string,
  methodProperties: Record<string, unknown>,
): MockResult<unknown> {
  const key = `${modelName}.${calledMethod}`;

  switch (key) {
    case 'Address.getCities': {
      const name = (methodProperties.FindByString as string) ?? 'Mock City';
      return {
        data: [
          {
            Ref: 'mock-city-ref-00000000-0000-0000-0000-000000000001',
            Description: name,
            DescriptionRu: name,
            Area: 'mock-area',
            AreaDescription: 'Mock область',
            SettlementType: 'місто',
            SettlementTypeDescription: 'місто',
          },
        ],
      };
    }

    case 'Address.searchSettlements':
      return { data: [] };

    case 'AddressGeneral.getWarehouses': {
      const wid =
        (methodProperties.WarehouseId as string | undefined) ?? '1';
      return {
        data: [
          {
            Ref: `mock-wh-ref-${wid}`,
            Number: wid,
            Description: `Відділення №${wid} (MOCK)`,
            DescriptionRu: `Отделение №${wid} (MOCK)`,
            ShortAddress: 'Mock address',
            CityRef:
              (methodProperties.CityRef as string | undefined) ??
              'mock-city-ref-00000000-0000-0000-0000-000000000001',
            CityDescription: 'Mock City',
            CategoryOfWarehouse: 'Branch',
            TypeOfWarehouse: 'mock',
          },
        ],
      };
    }

    case 'Counterparty.save':
      return {
        data: [
          {
            Ref: 'mock-recipient-counterparty-ref',
            Description: methodProperties.LastName ?? 'Mock Recipient',
            FirstName: methodProperties.FirstName,
            LastName: methodProperties.LastName,
            ContactPerson: {
              data: [{ Ref: 'mock-recipient-contact-ref' }],
            },
          },
        ],
      };

    case 'InternetDocument.save': {
      const ttnNumber = generateMockTtnNumber();
      return {
        data: [
          {
            Ref: 'mock-document-ref',
            IntDocNumber: ttnNumber,
            CostOnSite: 60,
            EstimatedDeliveryDate: formatPlusDays(new Date(), 2),
            TypeDocument: 'InternetDocument',
          },
        ],
      };
    }

    case 'TrackingDocument.getStatusDocuments': {
      const docs =
        (methodProperties.Documents as Array<{
          DocumentNumber: string;
          Phone: string;
        }>) ?? [];
      return {
        data: docs.map((d) => ({
          Number: d.DocumentNumber,
          Status: 'Тестовий статус (MOCK): прийнято до відправлення',
          StatusCode: '1',
          CitySender: 'Mock City Sender',
          CityRecipient: 'Mock City Recipient',
          WarehouseRecipient: 'Відділення №1 (MOCK)',
          ScheduledDeliveryDate: formatPlusDays(new Date(), 2),
        })),
      };
    }

    default:
      return { data: [] };
  }
}

function generateMockTtnNumber(): string {
  // Real TTNs look like 14-digit strings starting with 2045.
  const tail = String(Date.now()).slice(-10);
  return `2045${tail}`;
}

function formatPlusDays(d: Date, days: number): string {
  const t = new Date(d.getTime() + days * 86400 * 1000);
  const dd = String(t.getDate()).padStart(2, '0');
  const mm = String(t.getMonth() + 1).padStart(2, '0');
  const yyyy = t.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}
