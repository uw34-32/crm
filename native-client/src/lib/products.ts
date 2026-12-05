// A product's fields as the text a person types, checked and turned into a request body.

import { parseMoney } from './deals/money';
import { t } from '../i18n';

export type ProductBody = { name: string; price_minor: number; currency: string; stock: number };

export function productBody(draft: { name: string; price: string; stock: string }, currency: string): { body?: ProductBody; errors?: Record<string, string> } {
  const name = draft.name.trim();
  const price = parseMoney(draft.price.trim(), currency);
  const units = draft.stock.trim() || '0';
  const errors: Record<string, string> = {};
  if (!name) errors.name = t('Enter a name.');
  if (price.error) errors.price = price.error;
  if (!/^\d{1,9}$/.test(units)) errors.stock = t('Enter a whole number of units.');
  if (Object.keys(errors).length > 0) return { errors };
  return { body: { name, price_minor: price.minor ?? 0, currency, stock: Number(units) } };
}
