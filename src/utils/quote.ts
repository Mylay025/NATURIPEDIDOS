import { ProductItem } from '../data/products.ts';
import { QuoteItem, QuoteOrderMode, CustomerFormData } from '../types/quote.ts';

export const WHATSAPP_QUOTE_BASE_URL = 'https://wa.me/558695486610?utm_source=chatgpt.com';

export const FREE_SHIPPING_THRESHOLD_CENTS = 10000; // R$ 100,00
export const SHIPPING_FEE_CENTS = 1000; // R$ 10,00

/**
 * Formata um valor em centavos inteiros para moeda brasileira (ex: 745 -> "R$ 7,45").
 */
export function formatCurrencyCents(cents: number): string {
  const safeCents = Math.max(0, Math.round(cents));
  return (safeCents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Formata um valor numérico em reais para moeda brasileira (compatibilidade).
 */
export function formatCurrency(amount: number): string {
  return formatCurrencyCents(Math.round(amount * 100));
}

/**
 * Converte string monetária para centavos inteiros (fallback seguro).
 */
export function parsePriceToCents(priceStr: string): number {
  if (!priceStr) return 0;
  const clean = priceStr
    .replace(/\/kg/gi, '')
    .replace(/R\$/gi, '')
    .trim()
    .replace(/\./g, '')
    .replace(',', '.');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : Math.round(num * 100);
}

/**
 * Formata peso em gramas para exibição clara (ex: 500 -> "500g", 1000 -> "1kg", 1500 -> "1,5kg").
 */
export function formatWeightGrams(grams: number): string {
  const safeGrams = Math.max(0, Math.round(grams));
  if (safeGrams >= 1000) {
    const kg = safeGrams / 1000;
    if (safeGrams % 1000 === 0) {
      return `${kg}kg`;
    }
    return `${kg.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}kg`;
  }
  return `${safeGrams}g`;
}

export function isWeightBasedProduct(product: ProductItem): boolean {
  return product.saleType === 'peso' && typeof product.incrementGrams === 'number' && product.incrementGrams > 0;
}

export function isBasketProduct(product: ProductItem): boolean {
  return product.saleType === 'cesta' || Boolean(product.isBasket) || Boolean(product.freeShipping);
}

/**
 * Calcula o peso total em gramas de um item selecionado (sem arredondar antes do cálculo).
 */
export function calculateItemTotalGrams(item: QuoteItem): number {
  const qty = Math.max(0, Math.floor(item.quantity));
  if (qty <= 0) return 0;
  if (isWeightBasedProduct(item.product) && item.product.incrementGrams) {
    return qty * item.product.incrementGrams;
  }
  if (item.product.weightGrams) {
    return qty * item.product.weightGrams;
  }
  return 0;
}

/**
 * Calcula o preço de 1 incremento/seleção do produto em centavos inteiros.
 */
export function getSingleIncrementCents(product: ProductItem): number {
  if (isWeightBasedProduct(product) && product.incrementGrams) {
    const pricePerKgCents = product.pricePerKgCents ?? product.priceCents ?? parsePriceToCents(product.price);
    return Math.round((pricePerKgCents * product.incrementGrams) / 1000);
  }
  return product.unitPriceCents ?? product.priceCents ?? parsePriceToCents(product.price);
}

/**
 * Calcula o subtotal de um item em centavos inteiros.
 * Para produtos por peso: não arredonda o peso antes de calcular (pricePerKgCents * totalGrams / 1000).
 */
export function calculateItemSubtotalCents(item: QuoteItem): number {
  const qty = Math.max(0, Math.floor(item.quantity));
  if (qty <= 0) return 0;

  const product = item.product;
  if (isWeightBasedProduct(product) && product.incrementGrams) {
    const pricePerKgCents = product.pricePerKgCents ?? product.priceCents ?? parsePriceToCents(product.price);
    const totalGrams = qty * product.incrementGrams;
    return Math.round((pricePerKgCents * totalGrams) / 1000);
  }

  const unitPriceCents = product.unitPriceCents ?? product.priceCents ?? parsePriceToCents(product.price);
  return unitPriceCents * qty;
}

export function calculateItemSubtotal(item: QuoteItem): number {
  return calculateItemSubtotalCents(item) / 100;
}

/**
 * Calcula o subtotal de todos os produtos (em centavos), antes do frete.
 */
export function calculateSubtotalCents(items: QuoteItem[]): number {
  return items.reduce((acc, item) => acc + calculateItemSubtotalCents(item), 0);
}

export function calculateTotal(items: QuoteItem[]): number {
  return calculateSubtotalCents(items) / 100;
}

/**
 * Verifica se há pelo menos uma cesta válida no orçamento (quantidade > 0).
 */
export function hasBasketItem(items: QuoteItem[]): boolean {
  return items.some((item) => item.quantity > 0 && isBasketProduct(item.product));
}

/**
 * Calcula o valor do frete em centavos:
 * - Carrinho vazio ou subtotal 0: 0
 * - Contém qualquer cesta: 0 (frete grátis)
 * - Subtotal >= R$ 100,00 (10000 centavos): 0 (frete grátis)
 * - Subtotal < R$ 100,00 sem cesta: R$ 10,00 (1000 centavos)
 */
export function calculateShippingCents(items: QuoteItem[]): number {
  const validItems = items.filter((item) => item.quantity > 0);
  if (validItems.length === 0) return 0;

  const subtotalCents = calculateSubtotalCents(validItems);
  if (subtotalCents <= 0) return 0;

  if (hasBasketItem(validItems)) {
    return 0;
  }

  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }

  return SHIPPING_FEE_CENTS;
}

/**
 * Calcula o total final do pedido em centavos (subtotal dos produtos + frete).
 */
export function calculateGrandTotalCents(items: QuoteItem[]): number {
  const subtotalCents = calculateSubtotalCents(items);
  const shippingCents = calculateShippingCents(items);
  return subtotalCents + shippingCents;
}

/**
 * Retorna quanto falta em centavos para atingir o frete grátis (>= R$ 100,00).
 * Retorna 0 se já possui frete grátis.
 */
export function getRemainingForFreeShippingCents(items: QuoteItem[]): number {
  const validItems = items.filter((item) => item.quantity > 0);
  if (validItems.length === 0 || hasBasketItem(validItems)) return 0;
  const subtotalCents = calculateSubtotalCents(validItems);
  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;
  return FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents;
}

/**
 * Calcula a quantidade total de seleções/unidades somadas.
 */
export function calculateTotalUnits(items: QuoteItem[]): number {
  return items.reduce((acc, item) => acc + Math.max(0, Math.floor(item.quantity)), 0);
}

/**
 * Retorna a descrição amigável da quantidade selecionada para exibição na interface.
 */
export function formatSelectedQuantityDisplay(item: QuoteItem): string {
  const qty = Math.max(0, Math.floor(item.quantity));
  const product = item.product;

  if (isWeightBasedProduct(product) && product.incrementGrams) {
    const totalGrams = qty * product.incrementGrams;
    return `${qty}× ${product.incrementGrams}g (${formatWeightGrams(totalGrams)})`;
  }

  if (product.unit && product.unit.toLowerCase() !== 'unidade') {
    return `${qty}× ${product.unit}`;
  }

  return `${qty} ${qty === 1 ? 'unid.' : 'unid.'}`;
}

/**
 * Retorna a descrição dinâmica da quantidade aproximada de unidades para a seleção atual
 * (ex: 500g, 1kg, 1,5kg, 2kg) ou a referência padrão do produto.
 */
export function formatDynamicApproxDescription(
  product: ProductItem,
  selectedQuantity?: number
): string | undefined {
  const qty = selectedQuantity && selectedQuantity > 0 ? Math.floor(selectedQuantity) : 1;

  if (isWeightBasedProduct(product) && product.approxUnitEstimate) {
    const { min, max, labelPlural, extraNote = '' } = product.approxUnitEstimate;
    const incrementGrams = product.incrementGrams ?? 500;
    const incrementLabel = formatWeightGrams(incrementGrams);
    const totalGrams = qty * incrementGrams;
    const totalLabel = formatWeightGrams(totalGrams);
    const minTotal = min * qty;
    const maxTotal = max * qty;

    if (!selectedQuantity || qty <= 1) {
      return `A cada ${incrementLabel}, aproximadamente ${min} a ${max} ${labelPlural}${extraNote}.`;
    }

    return `Para ${totalLabel} (${qty}× ${incrementLabel}), aproximadamente ${minTotal} a ${maxTotal} ${labelPlural}${extraNote}.`;
  }

  if (!isWeightBasedProduct(product) && product.approxUnitEstimate && selectedQuantity && qty > 1) {
    const { min, max, labelPlural, extraNote = '' } = product.approxUnitEstimate;
    const minTotal = min * qty;
    const maxTotal = max * qty;
    const unitLower = (product.unit || 'unidade').trim().toLowerCase();
    const totalWeightText = product.weightGrams
      ? ` (${formatWeightGrams(qty * product.weightGrams)})`
      : '';

    if (unitLower === 'unidade') {
      return `Para ${qty} unidades${totalWeightText}, aproximadamente ${minTotal} a ${maxTotal} ${labelPlural}${extraNote}.`;
    }
    return `Para ${qty}× ${product.unit}${totalWeightText}, aproximadamente ${minTotal} a ${maxTotal} ${labelPlural}${extraNote}.`;
  }

  return product.approxUnitNote;
}

/**
 * Compatibilidade para assinatura antiga de toggle.
 */
export function getDefaultOrderMode(_product: ProductItem): QuoteOrderMode {
  return 'unit';
}

export function getAvailableOrderModes(_product: ProductItem): QuoteOrderMode[] {
  return [];
}

function formatWhatsAppCurrency(cents: number): string {
  return formatCurrencyCents(cents).replace(/\u00a0/g, ' ');
}

function getWhatsAppCategoryLabel(categoryName: string): string {
  const upper = categoryName.trim().toUpperCase();
  if (upper === 'HORTALIÇAS') {
    return 'VERDURAS E LEGUMES';
  }
  return upper;
}

const WHATSAPP_CATEGORY_ORDER = [
  'CESTAS',
  'FRUTAS',
  'VERDURAS E LEGUMES',
  'CARNES',
  'PEIXES',
  'FRIOS E FRUTOS DO MAR',
  'POLPAS (500G)',
  'POLPAS NATURAIS',
  'TEMPEROS E ESPECIARIAS',
  'OVOS',
  'CASTANHAS E OUTROS',
];

function formatWhatsAppItemLine(item: QuoteItem): string {
  const product = item.product;
  const qty = Math.floor(item.quantity);
  const itemValueText = formatWhatsAppCurrency(calculateItemSubtotalCents(item));

  if (isWeightBasedProduct(product) && product.incrementGrams) {
    const totalGrams = qty * product.incrementGrams;
    return `${product.name} (${formatWeightGrams(totalGrams)}): ${itemValueText}`;
  }

  const unitTrimmed = (product.unit || 'Unidade').trim();
  const unitLower = unitTrimmed.toLowerCase();

  // Produtos vendidos em pacotes fixos de 500g (ex: Manga Palmer, Polpa abacaxi)
  if (unitLower === '500g') {
    const totalGrams = qty * (product.weightGrams ?? 500);
    return `${product.name} (${formatWeightGrams(totalGrams)}): ${itemValueText}`;
  }

  // Produtos com especificação entre parênteses no nome (ex: "Banana Prata (1/2 dúzia)", "Repolho verde (1/2 unidade)")
  const parenMatch = product.name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const baseName = parenMatch[1].trim();
    const spec = parenMatch[2].trim().toLowerCase();

    if (spec === '1/2 dúzia') {
      const qtyLabel = qty === 1 ? '½ dúzia' : `${qty}× ½ dúzia`;
      return `${baseName} (${qtyLabel}): ${itemValueText}`;
    }
    if (spec === 'dúzia') {
      const qtyLabel = qty === 1 ? '1 dúzia' : `${qty} dúzias`;
      return `${baseName} (${qtyLabel}): ${itemValueText}`;
    }
    if (spec === '1/2 unidade') {
      const qtyLabel = qty === 1 ? '½ unidade' : `${qty}× ½ unidade`;
      return `${baseName} (${qtyLabel}): ${itemValueText}`;
    }
    if (spec === 'peça') {
      const qtyLabel = qty === 1 ? '1 peça' : `${qty} peças`;
      return `${baseName} (${qtyLabel}): ${itemValueText}`;
    }
  }

  if (unitLower === 'unidade') {
    const unitWord = qty === 1 ? 'unidade' : 'unidades';
    return `${product.name} (${qty} ${unitWord}): ${itemValueText}`;
  }

  const pluralMap: Record<string, string> = {
    bandeja: 'bandejas',
    pacote: 'pacotes',
    cartela: 'cartelas',
    pote: 'potes',
  };
  if (pluralMap[unitLower]) {
    const word = qty === 1 ? unitLower : pluralMap[unitLower];
    return `${product.name} (${qty} ${word}): ${itemValueText}`;
  }

  const qtyText = qty === 1 ? unitLower : `${qty}× ${unitLower}`;
  return `${product.name} (${qtyText}): ${itemValueText}`;
}

/**
 * Gera a mensagem organizada para envio pelo WhatsApp,
 * seguindo o modelo oficial da NATURI FRUTARIA com valores idênticos aos da tela.
 */
export function generateWhatsAppMessage(items: QuoteItem[], customer?: CustomerFormData): string {
  const validItems = items.filter((item) => item.quantity > 0);
  if (validItems.length === 0) return '';

  const sections: string[] = ['NATURI FRUTARIA\nORÇAMENTO DO PEDIDO'];

  if (customer?.fullName?.trim()) {
    const customerLines = [
      `CLIENTE: ${customer.fullName.trim()}`,
      `ENDEREÇO: ${(customer.address || '').trim()}`,
    ];
    if (customer.notes?.trim()) {
      customerLines.push(`OBSERVAÇÕES: ${customer.notes.trim()}`);
    }
    sections.push(customerLines.join('\n'));
  } else if (customer?.notes?.trim()) {
    sections.push(`OBSERVAÇÕES: ${customer.notes.trim()}`);
  }

  const groupedByCategory = new Map<string, string[]>();
  for (const item of validItems) {
    const catLabel = getWhatsAppCategoryLabel(item.product.category);
    const list = groupedByCategory.get(catLabel) ?? [];
    list.push(formatWhatsAppItemLine(item));
    groupedByCategory.set(catLabel, list);
  }

  const orderedCategories = Array.from(groupedByCategory.keys()).sort((a, b) => {
    const idxA = WHATSAPP_CATEGORY_ORDER.indexOf(a);
    const idxB = WHATSAPP_CATEGORY_ORDER.indexOf(b);
    const rankA = idxA === -1 ? 999 : idxA;
    const rankB = idxB === -1 ? 999 : idxB;
    return rankA - rankB;
  });

  for (const categoryHeader of orderedCategories) {
    const lines = groupedByCategory.get(categoryHeader) ?? [];
    sections.push(`${categoryHeader}\n\n${lines.join('\n\n')}`);
  }

  const subtotalCents = calculateSubtotalCents(validItems);
  const shippingCents = calculateShippingCents(validItems);
  const grandTotalCents = calculateGrandTotalCents(validItems);
  const basketIncluded = hasBasketItem(validItems);

  const shippingText = basketIncluded
    ? 'Grátis (pedido com cesta)'
    : shippingCents === 0
    ? 'Grátis (compras a partir de R$ 100,00)'
    : formatWhatsAppCurrency(shippingCents);

  sections.push(
    `RESUMO DO PEDIDO\n\n` +
      `Subtotal dos produtos: ${formatWhatsAppCurrency(subtotalCents)}\n` +
      `Frete: ${shippingText}\n\n` +
      `VALOR TOTAL: ${formatWhatsAppCurrency(grandTotalCents)}`
  );

  sections.push('Olá, gostaria de prosseguir com essa lista de orçamento, aguardando retorno.');
  sections.push('Naturi Frutaria 🍃');

  return sections.join('\n\n');
}

/**
 * Gera o link completo para o WhatsApp com a mensagem codificada em URL.
 */
export function getWhatsAppQuoteUrl(items: QuoteItem[], customer?: CustomerFormData): string {
  const message = generateWhatsAppMessage(items, customer);
  if (!message) {
    return WHATSAPP_QUOTE_BASE_URL;
  }
  const separator = WHATSAPP_QUOTE_BASE_URL.includes('?') ? '&' : '?';
  return `${WHATSAPP_QUOTE_BASE_URL}${separator}text=${encodeURIComponent(message)}`;
}
