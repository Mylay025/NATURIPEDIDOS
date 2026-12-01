import { ProductItem } from '../data/products.ts';

export type QuoteOrderMode = 'kg' | 'unit' | 'dozen' | 'half_dozen';

export interface QuoteItem {
  product: ProductItem;
  quantity: number;
  orderMode?: QuoteOrderMode;
}

export interface CustomerFormData {
  fullName: string;
  address: string;
  notes?: string;
}

export const INITIAL_CUSTOMER_FORM: CustomerFormData = {
  fullName: '',
  address: '',
  notes: '',
};
