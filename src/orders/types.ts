export type PayerType = 'Sender' | 'Recipient';

/** Raw values exactly as parsed from the text (before normalization/validation). */
export interface OrderDraft {
  name?: string;
  phone?: string;
  city?: string;
  warehouse?: string;
  description?: string;
  cost?: string;
  weight?: string;
  payer?: string;
  cashOnDelivery?: string;
}

/** Fully normalized order, ready for the Nova Poshta service. */
export interface ParsedOrder {
  name: string;
  phone: string;          // canonical 380XXXXXXXXX
  city: string;
  warehouse: string;      // warehouse number as string, e.g. "5"
  description: string;
  cost: number;           // UAH
  weight: number;         // kg
  payer: PayerType;
  cashOnDelivery: boolean;
}
