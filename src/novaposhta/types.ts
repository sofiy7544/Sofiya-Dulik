export interface NpResponse<T> {
  success: boolean;
  data: T[];
  errors: string[];
  warnings: string[] | Record<string, unknown>;
  info: unknown;
  messageCodes: string[];
  errorCodes: string[];
  warningCodes: string[];
  infoCodes: string[];
}

export interface NpCity {
  Ref: string;
  Description: string;
  DescriptionRu: string;
  Area: string;
  AreaDescription?: string;
  SettlementType?: string;
  SettlementTypeDescription?: string;
}

export interface NpWarehouse {
  Ref: string;
  Number: string;
  Description: string;
  DescriptionRu: string;
  ShortAddress: string;
  CityRef: string;
  CityDescription: string;
  CategoryOfWarehouse?: string;
  TypeOfWarehouse?: string;
}

export interface NpCounterparty {
  Ref: string;
  Description: string;
  FirstName?: string;
  LastName?: string;
  MiddleName?: string;
  Phones?: string;
  ContactPerson?: { data: NpContactPerson[] };
}

export interface NpContactPerson {
  Ref: string;
  Description: string;
  FirstName?: string;
  LastName?: string;
  MiddleName?: string;
  Phones?: string;
}

export interface NpInternetDocumentResult {
  Ref: string;
  CostOnSite?: number;
  EstimatedDeliveryDate?: string;
  IntDocNumber: string;
  TypeDocument?: string;
}

export interface NpTrackingItem {
  Number: string;
  Status: string;
  StatusCode: string;
  WarehouseRecipient?: string;
  RecipientDateTime?: string;
  ScheduledDeliveryDate?: string;
  ActualDeliveryDate?: string;
  DateScan?: string;
  CityRecipient?: string;
  CitySender?: string;
}
