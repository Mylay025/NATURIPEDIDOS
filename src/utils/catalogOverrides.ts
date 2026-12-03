import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseInitError,
  handleFirestoreError,
  OperationType,
} from '../firebase.ts';
import { PRODUCT_BY_ID, PRODUCT_CATEGORIES, ProductCategory, ProductItem } from '../data/products.ts';

export const CATALOG_OVERRIDES_COLLECTION = 'catalog_overrides';
export const CATALOG_OVERRIDES_DOC_ID = 'main';
export const CATALOG_OVERRIDES_PATH = `${CATALOG_OVERRIDES_COLLECTION}/${CATALOG_OVERRIDES_DOC_ID}`;

const MAX_PRICE_CENTS = 10_000_000; // R$ 100.000,00 safety bound
const MAX_OVERRIDES_COUNT = 500;

export interface CatalogOverrideEntry {
  priceCents?: number;
  active?: boolean;
}

export type CatalogOverridesMap = Record<string, CatalogOverrideEntry>;

export interface FetchOverridesResult {
  overrides: CatalogOverridesMap;
  fromFirebase: boolean;
  errorMessage?: string;
}

function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatAdminProductPrice(product: ProductItem, overrideCents?: number): string {
  const effectiveCents =
    typeof overrideCents === 'number' && Number.isInteger(overrideCents) && overrideCents > 0
      ? overrideCents
      : product.priceCents;
  return product.saleType === 'peso' ? `${formatBrl(effectiveCents)}/kg` : formatBrl(effectiveCents);
}

/**
 * Sanitiza um mapa de alterações vindo do Firestore ou da interface administrativa,
 * mantendo apenas IDs válidos do catálogo original e campos estritamente permitidos.
 */
export function sanitizeOverridesMap(
  rawOverrides: unknown,
  baseById: Map<string, ProductItem> = PRODUCT_BY_ID
): CatalogOverridesMap {
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
    return {};
  }

  const sanitized: CatalogOverridesMap = {};
  const entries = Object.entries(rawOverrides as Record<string, unknown>);

  for (const [productId, rawEntry] of entries) {
    if (Object.keys(sanitized).length >= MAX_OVERRIDES_COUNT) break;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) continue;

    const baseProduct = baseById.get(productId);
    if (!baseProduct) continue;

    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
    const entryObj = rawEntry as Record<string, unknown>;
    const cleanEntry: CatalogOverrideEntry = {};

    if (typeof entryObj.priceCents === 'number' && Number.isFinite(entryObj.priceCents)) {
      const rounded = Math.round(entryObj.priceCents);
      if (rounded > 0 && rounded <= MAX_PRICE_CENTS && rounded !== baseProduct.priceCents) {
        cleanEntry.priceCents = rounded;
      }
    }

    if (entryObj.active === false) {
      cleanEntry.active = false;
    }

    if (cleanEntry.priceCents !== undefined || cleanEntry.active !== undefined) {
      sanitized[productId] = cleanEntry;
    }
  }

  return sanitized;
}

/**
 * Busca exclusivamente o documento único `catalog_overrides/main` no Firestore (1 leitura).
 * Em caso de erro, quota excedida, offline ou timeout, retorna mapa vazio mantendo 100% do catálogo original.
 */
export async function fetchCatalogOverrides(
  timeoutMs: number = 4500
): Promise<FetchOverridesResult> {
  if (!db) {
    return {
      overrides: {},
      fromFirebase: false,
      errorMessage: firebaseInitError ?? 'Configuração do Firebase ausente.',
    };
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const docRef = doc(db, CATALOG_OVERRIDES_COLLECTION, CATALOG_OVERRIDES_DOC_ID);
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error('firestore_timeout')), timeoutMs);
    });

    const snap = await Promise.race([getDoc(docRef), timeoutPromise]);
    if (timeoutId) clearTimeout(timeoutId);

    if (!snap.exists()) {
      return { overrides: {}, fromFirebase: true };
    }

    const data = snap.data();
    const clean = sanitizeOverridesMap(data?.overrides);
    return { overrides: clean, fromFirebase: true };
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Fallback ativo para catálogo local (Firestore indisponível):', message);
    return {
      overrides: {},
      fromFirebase: false,
      errorMessage: message,
    };
  }
}

/**
 * Aplica alterações administrativas (preço e status ativo/inativo) em memória
 * sobre uma cópia imutável do catálogo original do código-fonte.
 */
export function applyCatalogOverrides(
  baseCategories: ProductCategory[] = PRODUCT_CATEGORIES,
  overrides: CatalogOverridesMap = {},
  options: { includeInactive?: boolean } = {}
): {
  categories: ProductCategory[];
  productById: Map<string, ProductItem>;
  inactiveIds: Set<string>;
} {
  const includeInactive = Boolean(options.includeInactive);
  const productById = new Map<string, ProductItem>();
  const inactiveIds = new Set<string>();
  const categories: ProductCategory[] = [];

  for (const cat of baseCategories) {
    const effectiveItems: ProductItem[] = [];

    for (const item of cat.items) {
      const ov = overrides[item.id];
      const isInactive = ov?.active === false;
      if (isInactive) {
        inactiveIds.add(item.id);
      }

      if (!includeInactive && isInactive) {
        continue;
      }

      const hasValidPriceOverride =
        typeof ov?.priceCents === 'number' &&
        Number.isInteger(ov.priceCents) &&
        ov.priceCents > 0 &&
        ov.priceCents <= MAX_PRICE_CENTS;

      const effectivePriceCents = hasValidPriceOverride ? ov!.priceCents! : item.priceCents;

      const mergedItem: ProductItem =
        effectivePriceCents === item.priceCents
          ? item
          : {
              ...item,
              priceCents: effectivePriceCents,
              price:
                item.saleType === 'peso'
                  ? `${formatBrl(effectivePriceCents)}/kg`
                  : formatBrl(effectivePriceCents),
              ...(item.saleType === 'peso'
                ? { pricePerKgCents: effectivePriceCents }
                : { unitPriceCents: effectivePriceCents }),
            };

      effectiveItems.push(mergedItem);
      productById.set(mergedItem.id, mergedItem);
    }

    if (effectiveItems.length > 0 || includeInactive) {
      categories.push({
        ...cat,
        items: effectiveItems,
      });
    }
  }

  return { categories, productById, inactiveIds };
}

/**
 * Grava somente as diferenças em relação ao catálogo original em `catalog_overrides/main`.
 */
export async function saveCatalogOverrides(
  draftOverrides: CatalogOverridesMap
): Promise<CatalogOverridesMap> {
  if (!db || !auth) {
    throw new Error(
      firebaseInitError ?? 'Configuração do Firebase ausente ou falha na inicialização.'
    );
  }

  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Administrador não autenticado no Firebase.');
  }

  const cleanOverrides = sanitizeOverridesMap(draftOverrides, PRODUCT_BY_ID);

  try {
    await setDoc(doc(db, CATALOG_OVERRIDES_COLLECTION, CATALOG_OVERRIDES_DOC_ID), {
      overrides: cleanOverrides,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    return cleanOverrides;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CATALOG_OVERRIDES_PATH);
  }
}
