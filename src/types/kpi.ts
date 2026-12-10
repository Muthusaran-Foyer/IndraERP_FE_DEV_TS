export type KPISlug =
  | 'enquiry'
  | 'customer-order'
  | 'customer-offer'
  | 'supplier-offer'
  | 'schedule'
  | 'shipment'
  | 'debit-note'
  | 'payment'
  | 'supplier-pricelist'
  | 'packing-list'
  | 'goods-inward'
  | 'store-transfer';

export type BusinessType = 'agency' | 'trading' | 'store';

export interface KPICardItem {
  key: string;              // Unique metric key
  title: string;            // Card header title
  value: string;            // Formatted display value (e.g., "1,450", "₹5,20,000", "78.5%", "Maersk Line")
  raw_value: number | null; // Raw numeric value (if applicable)
  subtext: string;          // Contextual subtext / description
  converted_count?: number; // (Optional) For conversion metrics
  percentage?: number;      // (Optional) For percentage metrics
}

export interface BaseKPIRequest {
  business_type: BusinessType;
  com_key?: number | string;
  from_date?: string; // YYYY-MM-DD
  to_date?: string;   // YYYY-MM-DD
  currency?: 'INR' | 'USD' | 'EUR' | 'GBP' | string;
}

export interface KPIResponse {
  cards: KPICardItem[];
  [key: string]: any;
}
