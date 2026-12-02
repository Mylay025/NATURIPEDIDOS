import { PRODUCT_CATEGORIES, ProductCategory, ProductItem } from '../data/products.ts';

export interface SearchSuggestion {
  label: string;
  query: string;
}

export interface SmartSearchCategoryResult {
  category: ProductCategory;
  items: ProductItem[];
  topScore: number;
}

export interface SmartSearchResult {
  categories: ProductCategory[];
  totalMatches: number;
  usedFuzzyMatch: boolean;
  appliedCorrection: SearchSuggestion | null;
  suggestions: SearchSuggestion[];
}

const STOPWORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'a',
  'o',
  'as',
  'os',
  'um',
  'uma',
  'ao',
  'aos',
]);

const SINGULAR_EXCEPTIONS = new Set([
  'brocolis',
  'ananas',
  'pais',
  'cais',
  'lapis',
  'simples',
  'gratis',
  'dois',
  'tres',
  'seis',
]);

/**
 * Normaliza texto para busca sem alterar o nome original exibido no catálogo.
 * - Converte para minúsculas
 * - Remove acentos e diacríticos
 * - Substitui hífens e pontuações por espaços
 * - Remove espaços duplicados
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_/.,;:()!?'"`´~^+*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeKeepAccents(text: string): string {
  return text
    .toLowerCase()
    .replace(/[-_/.,;:()!?'"`´~^+*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converte palavras comuns do português do plural para uma forma canônica singular.
 */
export function singularizeToken(token: string): string {
  if (!token || token.length <= 2 || SINGULAR_EXCEPTIONS.has(token)) {
    return token;
  }

  if (token === 'pes') return 'pe';
  if (token === 'paes') return 'pao';

  if (token.length >= 5 && token.endsWith('oes')) {
    return token.slice(0, -3) + 'ao';
  }
  if (token.length >= 5 && token.endsWith('aes')) {
    return token.slice(0, -3) + 'ao';
  }
  if (token.length >= 5 && token.endsWith('aos')) {
    return token.slice(0, -3) + 'ao';
  }
  if (token.length >= 5 && token.endsWith('ais')) {
    return token.slice(0, -3) + 'al';
  }
  if (token.length >= 5 && token.endsWith('eis')) {
    return token.slice(0, -3) + 'el';
  }
  if (token.length >= 5 && token.endsWith('ois')) {
    return token.slice(0, -3) + 'ol';
  }
  if (token.length >= 5 && token.endsWith('uis')) {
    return token.slice(0, -3) + 'ul';
  }
  if (token.length >= 4 && token.endsWith('ns')) {
    return token.slice(0, -2) + 'm';
  }
  if (
    token.length >= 5 &&
    (token.endsWith('res') || token.endsWith('zes') || token.endsWith('ses'))
  ) {
    return token.slice(0, -2);
  }
  if (token.length >= 4 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }

  return token;
}

/**
 * Gera chave fonética simplificada para tolerar variações ortográficas comuns em PT-BR
 * (ex: "beringela" -> "berinjela", "senoura" -> "cenoura", "melansia" -> "melancia", "xuxu" -> "chuchu").
 */
function phoneticPt(token: string): string {
  if (token.length < 4) return token;
  let out = token;
  if (out.startsWith('h')) {
    out = out.slice(1);
  }
  out = out
    .replace(/ch/g, 'x')
    .replace(/g([ei])/g, 'j$1')
    .replace(/c([ei])/g, 's$1')
    .replace(/z/g, 's')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/qu([ei])/g, 'k$1')
    .replace(/(.)\1+/g, '$1');
  return out;
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }

      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function tokenizeNormalized(normalized: string): string[] {
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

function stripDiacritics(ch: string): string {
  return ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function hasDiacritic(ch: string): boolean {
  return ch !== stripDiacritics(ch);
}

/**
 * Garante que um prefixo acentuado digitado (ex: "maçã") não faça prefix match falso em palavras sem acento compatível (ex: "macaxeira").
 */
function accentedPrefixCompatible(rawQueryToken: string, rawTargetToken: string): boolean {
  if (rawTargetToken.length < rawQueryToken.length) return false;
  for (let i = 0; i < rawQueryToken.length; i++) {
    const qCh = rawQueryToken[i];
    const tCh = rawTargetToken[i];
    if (stripDiacritics(qCh) !== stripDiacritics(tCh)) return false;
    if (hasDiacritic(qCh) && qCh !== tCh) return false;
  }
  return true;
}

function compatibleFirstChar(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a[0] === b[0]) return true;
  if (a.length > 1 && b.length > 1 && a[0] === b[1] && a[1] === b[0]) return true;

  const pa = phoneticPt(a);
  const pb = phoneticPt(b);
  if (pa && pb && pa[0] === pb[0]) return true;

  const c0 = a[0];
  const d0 = b[0];
  const similarPairs =
    (c0 === 'c' && (d0 === 's' || d0 === 'k' || d0 === 'q')) ||
    (d0 === 'c' && (c0 === 's' || c0 === 'k' || c0 === 'q')) ||
    (c0 === 'g' && d0 === 'j') ||
    (d0 === 'g' && c0 === 'j') ||
    (c0 === 'x' && d0 === 'c') ||
    (d0 === 'x' && c0 === 'c');
  return similarPairs;
}

// Sinônimos e variações semânticas reais do catálogo
const TOKEN_SYNONYMS: Record<string, string[]> = {
  mandioca: ['macaxeira'],
  aipim: ['macaxeira'],
  mexerica: ['tangerina', 'tanja'],
  bergamota: ['tangerina', 'tanja'],
  ponkan: ['tangerina', 'pocan'],
  poncan: ['tangerina', 'pocan'],
  pocan: ['tangerina', 'pocan'],
  tanja: ['tangerina', 'tanja'],
  tangerina: ['tangerina', 'tanja'],
  coentro: ['cheiro verde'],
  cebolinha: ['cheiro verde'],
  jerimum: ['abobora'],
  abobora: ['jerimum'],
  bife: ['contrafile', 'alcatra', 'patinho', 'coxao', 'file mignon', 'picanha'],
  churrasco: ['picanha', 'contrafile', 'alcatra', 'costela', 'cupim', 'toscana', 'calabresa'],
  bovino: [
    'contrafile',
    'alcatra',
    'patinho',
    'coxao',
    'mignon',
    'picanha',
    'costela bovina',
    'carne de sol',
    'carne moida',
    'lagarto',
    'cupim',
    'rabada',
    'osso buco',
    'figado',
    'coracao',
    'mao de vaca',
  ],
  bovina: ['bovino'],
  boi: ['bovino'],
  suino: ['leitao', 'toscana', 'costelinha', 'pernil', 'bisteca', 'bacon', 'calabresa'],
  suina: ['suino'],
  porco: ['suino'],
  salada: ['alface', 'rucula', 'tomate', 'pepino', 'cenoura', 'beterraba', 'repolho', 'couve'],
  cha: [
    'camomila',
    'erva doce',
    'hibisco',
    'hortela',
    'boldo',
    'cavalinha',
    'espinheira',
    'alfazema',
    'sene',
    'alecrim',
  ],
  suco: ['polpa', 'laranja', 'limao', 'maracuja', 'acerola', 'goiaba', 'abacaxi', 'caju', 'uva'],
  oleo: ['azeite'],
  doces: ['doce', 'rapadura', 'melaco', 'mel'],
  doce: ['rapadura', 'melaco', 'mel'],
  pescado: ['peixe', 'tilapia', 'tambaqui', 'branquinho'],
  pescados: ['peixe', 'tilapia', 'tambaqui', 'branquinho'],
  kit: ['cesta'],
  combo: ['cesta'],
};

// Palavras-chave de categoria/família -> IDs reais das categorias do catálogo
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  cesta: ['cestas'],
  fruta: ['frutas'],
  verdura: ['verduras-legumes', 'hortalicas'],
  legume: ['verduras-legumes'],
  hortalica: ['hortalicas'],
  folha: ['hortalicas'],
  carne: ['carnes'],
  peixe: ['peixes'],
  frio: ['frios-frutos-mar'],
  polpa: ['polpas', 'polpas-naturais'],
  tempero: ['temperos'],
  especiaria: ['temperos'],
  ovo: ['ovos'],
  castanha: ['castanhas-outros'],
};

interface IndexedToken {
  raw: string;
  norm: string;
  singular: string;
  phonetic: string;
}

interface IndexedProduct {
  product: ProductItem;
  categoryId: string;
  categoryIndex: number;
  itemIndex: number;
  rawName: string;
  normName: string;
  nameTokens: IndexedToken[];
  unitTokens: IndexedToken[];
  descTokens: IndexedToken[];
  categoryTokens: IndexedToken[];
  allDirectTokens: IndexedToken[];
}

function buildIndexedTokens(text: string): IndexedToken[] {
  const rawNormalized = normalizeKeepAccents(text);
  const rawParts = rawNormalized ? rawNormalized.split(' ').filter(Boolean) : [];
  return rawParts.map((rawPart) => {
    const norm = normalizeText(rawPart);
    const singular = singularizeToken(norm);
    return {
      raw: rawPart,
      norm,
      singular,
      phonetic: phoneticPt(singular),
    };
  });
}

interface CatalogSearchIndex {
  catalog: IndexedProduct[];
  exactVocabulary: Set<string>;
  suggestionCandidates: { label: string; norm: string; tokens: IndexedToken[]; priority: number }[];
}

const INDEX_CACHE = new WeakMap<ProductCategory[], CatalogSearchIndex>();

function buildCatalogIndex(categories: ProductCategory[]): CatalogSearchIndex {
  const cached = INDEX_CACHE.get(categories);
  if (cached) return cached;

  const catalog: IndexedProduct[] = [];
  const exactVocabulary = new Set<string>();
  const suggestionCandidates: { label: string; norm: string; tokens: IndexedToken[]; priority: number }[] = [];
  const seenLabels = new Set<string>();

  categories.forEach((category, categoryIndex) => {
    const catTokens = buildIndexedTokens(category.title);
    catTokens.forEach((t) => {
      exactVocabulary.add(t.norm);
      exactVocabulary.add(t.singular);
    });

    if (!seenLabels.has(category.title)) {
      seenLabels.add(category.title);
      suggestionCandidates.push({
        label: category.badge,
        norm: normalizeText(category.badge),
        tokens: buildIndexedTokens(category.badge),
        priority: 2,
      });
    }

    category.items.forEach((product, itemIndex) => {
      const nameTokens = buildIndexedTokens(product.name);
      const unitTokens = buildIndexedTokens(product.unit);
      const descTokens = product.descriptionItems
        ? buildIndexedTokens(product.descriptionItems.join(' '))
        : [];

      nameTokens.forEach((t) => {
        if (!STOPWORDS.has(t.norm)) {
          exactVocabulary.add(t.norm);
          exactVocabulary.add(t.singular);
        }
      });

      if (!seenLabels.has(product.name)) {
        seenLabels.add(product.name);
        suggestionCandidates.push({
          label: product.name,
          norm: normalizeText(product.name),
          tokens: nameTokens,
          priority: 1,
        });
      }

      catalog.push({
        product,
        categoryId: category.id,
        categoryIndex,
        itemIndex,
        rawName: normalizeKeepAccents(product.name),
        normName: normalizeText(product.name),
        nameTokens,
        unitTokens,
        descTokens,
        categoryTokens: catTokens,
        allDirectTokens: [...nameTokens, ...unitTokens],
      });
    });
  });

  Object.keys(CATEGORY_KEYWORDS).forEach((k) => exactVocabulary.add(k));

  const built: CatalogSearchIndex = { catalog, exactVocabulary, suggestionCandidates };
  INDEX_CACHE.set(categories, built);
  return built;
}

interface TokenMatchResult {
  score: number;
  usedFuzzy: boolean;
  matchedCanonical?: string;
}

function matchSingleTokenAgainstList(
  qRaw: string,
  qNorm: string,
  qSingular: string,
  qPhonetic: string,
  tokens: IndexedToken[],
  weightMultiplier: number,
  allowFuzzy: boolean,
  exactVocabulary: Set<string>
): TokenMatchResult | null {
  let bestScore = 0;
  let usedFuzzy = false;
  let matchedCanonical: string | undefined;

  const isExactKnownWord = exactVocabulary.has(qNorm) || exactVocabulary.has(qSingular);

  for (const t of tokens) {
    if (!t.norm) continue;

    // 1. Correspondência exata com acento
    if (t.raw === qRaw) {
      const s = 140 * weightMultiplier;
      if (s > bestScore) {
        bestScore = s;
        usedFuzzy = false;
        matchedCanonical = t.raw;
      }
      continue;
    }

    // 2. Correspondência exata sem acento ou singular/plural
    if (t.norm === qNorm || t.singular === qSingular || t.norm === qSingular || t.singular === qNorm) {
      const s = 125 * weightMultiplier;
      if (s > bestScore) {
        bestScore = s;
        usedFuzzy = false;
        matchedCanonical = t.raw;
      }
      continue;
    }

    // 3. Correspondência por prefixo (ex: "m" -> "maca", "tomat" -> "tomate", "piment" -> "pimentao")
    // Para termos >= 3 letras que já formam uma palavra exata do catálogo (ex: "maca", "mel", "lima"), não casa outra palavra diferente (ex: "macaxeira", "melancia", "limao")
    const blockPrefixBecauseExactWord = qNorm.length >= 3 && isExactKnownWord;
    if (
      qNorm.length >= 1 &&
      !blockPrefixBecauseExactWord &&
      (t.norm.startsWith(qNorm) || t.singular.startsWith(qSingular)) &&
      accentedPrefixCompatible(qRaw, t.raw)
    ) {
      const prefixBase = qNorm.length >= 3 ? 88 : qNorm.length === 2 ? 82 : 76;
      const s = prefixBase * weightMultiplier;
      if (s > bestScore) {
        bestScore = s;
        usedFuzzy = false;
        matchedCanonical = t.raw;
      }
      continue;
    }

    // 4. Variações fonéticas e erros simples de digitação (somente se não for outra palavra exata conhecida)
    if (allowFuzzy && qNorm.length >= 4 && !isExactKnownWord) {
      if (t.phonetic === qPhonetic && qPhonetic.length >= 4) {
        const s = 72 * weightMultiplier;
        if (s > bestScore) {
          bestScore = s;
          usedFuzzy = true;
          matchedCanonical = t.raw;
        }
        continue;
      }

      const maxDist = qNorm.length >= 6 ? 2 : 1;
      if (
        Math.abs(t.singular.length - qSingular.length) <= maxDist &&
        compatibleFirstChar(qSingular, t.singular)
      ) {
        const distNorm = damerauLevenshtein(qNorm, t.norm);
        const distSing = damerauLevenshtein(qSingular, t.singular);
        const dist = Math.min(distNorm, distSing);

        if (dist <= maxDist) {
          const s = (dist === 1 ? 66 : 48) * weightMultiplier;
          if (s > bestScore) {
            bestScore = s;
            usedFuzzy = true;
            matchedCanonical = t.raw;
          }
        }
      }
    }
  }

  if (bestScore <= 0) return null;
  return { score: bestScore, usedFuzzy, matchedCanonical };
}

function expandPhraseTokens(phrase: string): string[] {
  return tokenizeNormalized(normalizeText(phrase)).filter((t) => !STOPWORDS.has(t));
}

function matchProduct(
  entry: IndexedProduct,
  rawQuery: string,
  normQuery: string,
  queryTokens: { raw: string; norm: string; singular: string; phonetic: string }[],
  exactVocabulary: Set<string>
): { score: number; usedFuzzy: boolean; matchedTerms: string[] } | null {
  let totalScore = 0;
  let usedFuzzy = false;
  const matchedTerms: string[] = [];

  // Bônus por correspondência direta da frase inteira no nome do produto
  if (entry.rawName === rawQuery) {
    totalScore += 500;
  } else if (entry.normName === normQuery) {
    totalScore += 450;
  } else if (entry.normName.startsWith(normQuery)) {
    const queryLastToken = queryTokens[queryTokens.length - 1];
    const queryLastIsExact =
      queryLastToken &&
      (exactVocabulary.has(queryLastToken.norm) || exactVocabulary.has(queryLastToken.singular));
    if (!queryLastIsExact || entry.normName.startsWith(normQuery + ' ') || entry.normName === normQuery) {
      totalScore += 220;
    }
  } else if (normQuery.length >= 4 && entry.normName.includes(` ${normQuery} `)) {
    totalScore += 140;
  }

  const meaningfulTokens = queryTokens.filter((t) => !STOPWORDS.has(t.norm));
  const activeTokens = meaningfulTokens.length > 0 ? meaningfulTokens : queryTokens;

  for (const qt of activeTokens) {
    let bestTokenMatch: TokenMatchResult | null = null;

    // A) Nome do produto (peso 1.0)
    const nameMatch = matchSingleTokenAgainstList(
      qt.raw,
      qt.norm,
      qt.singular,
      qt.phonetic,
      entry.nameTokens,
      1.0,
      true,
      exactVocabulary
    );
    if (nameMatch) {
      bestTokenMatch = nameMatch;
    }

    // B) Unidade/embalagem do produto (peso 0.65, apenas para termos >= 2 caracteres)
    if (qt.norm.length >= 2) {
      const unitMatch = matchSingleTokenAgainstList(
        qt.raw,
        qt.norm,
        qt.singular,
        qt.phonetic,
        entry.unitTokens,
        0.65,
        false,
        exactVocabulary
      );
      if (unitMatch && (!bestTokenMatch || unitMatch.score > bestTokenMatch.score)) {
        bestTokenMatch = unitMatch;
      }
    }

    // C) Categoria (para termos de família como "carne", "frutas", "verduras", "ovos", "polpas", "peixes")
    const mappedCatIds = CATEGORY_KEYWORDS[qt.singular] ?? CATEGORY_KEYWORDS[qt.norm];
    if (mappedCatIds && mappedCatIds.includes(entry.categoryId)) {
      const catScore = 60;
      if (!bestTokenMatch || catScore > bestTokenMatch.score) {
        bestTokenMatch = { score: catScore, usedFuzzy: false };
      }
    }

    // D) Sinônimos e termos relacionados (somente se ainda não houve correspondência forte direta)
    if (!bestTokenMatch || bestTokenMatch.score < 80) {
      const synonyms = TOKEN_SYNONYMS[qt.norm] ?? TOKEN_SYNONYMS[qt.singular];
      if (synonyms) {
        for (const synPhrase of synonyms) {
          const synTokens = expandPhraseTokens(synPhrase);
          if (synTokens.length === 0) continue;

          const allSynMatched = synTokens.every((st) => {
            const stSing = singularizeToken(st);
            return entry.nameTokens.some(
              (nt) => nt.norm === st || nt.singular === stSing || nt.norm === stSing
            );
          });

          if (allSynMatched) {
            const synScore = 52;
            if (!bestTokenMatch || synScore > bestTokenMatch.score) {
              bestTokenMatch = { score: synScore, usedFuzzy: false };
            }
          }
        }
      }
    }

    // E) Itens descritivos das cestas (peso 0.35 — apenas para termos >= 2 caracteres)
    if (!bestTokenMatch && qt.norm.length >= 2 && entry.descTokens.length > 0) {
      const descMatch = matchSingleTokenAgainstList(
        qt.raw,
        qt.norm,
        qt.singular,
        qt.phonetic,
        entry.descTokens,
        0.35,
        false,
        exactVocabulary
      );
      if (descMatch) {
        bestTokenMatch = descMatch;
      }
    }

    // Em buscas com múltiplas palavras, todos os termos relevantes precisam corresponder
    if (!bestTokenMatch) {
      return null;
    }

    totalScore += bestTokenMatch.score;
    if (bestTokenMatch.usedFuzzy) {
      usedFuzzy = true;
    }
    if (bestTokenMatch.matchedCanonical) {
      matchedTerms.push(bestTokenMatch.matchedCanonical);
    }
  }

  // Pequeno desempate para nomes mais curtos/exatos (ex: "Maçã" antes de "Maçã verde" antes de "Banana maçã")
  if (entry.nameTokens.length === activeTokens.length && totalScore >= 120) {
    totalScore += 35;
  }

  return { score: totalScore, usedFuzzy, matchedTerms };
}

function findSuggestionsForQuery(
  normQuery: string,
  queryTokens: { raw: string; norm: string; singular: string; phonetic: string }[],
  suggestionCandidates: CatalogSearchIndex['suggestionCandidates']
): SearchSuggestion[] {
  const meaningful = queryTokens.filter((t) => !STOPWORDS.has(t.norm));
  if (meaningful.length === 0) return [];

  const scored: { label: string; score: number }[] = [];

  for (const cand of suggestionCandidates) {
    let score = 0;
    for (const qt of meaningful) {
      for (const ct of cand.tokens) {
        if (STOPWORDS.has(ct.norm)) continue;
        if (ct.norm === qt.norm || ct.singular === qt.singular) {
          score += 100;
          break;
        }
        if (ct.phonetic === qt.phonetic && qt.phonetic.length >= 4) {
          score += 80;
          break;
        }
        const maxDist = Math.max(2, Math.floor(Math.max(qt.norm.length, ct.norm.length) / 3));
        const dist = Math.min(
          damerauLevenshtein(qt.norm, ct.norm),
          damerauLevenshtein(qt.singular, ct.singular)
        );
        if (dist <= maxDist && compatibleFirstChar(qt.singular, ct.singular)) {
          score += Math.max(20, 75 - dist * 18);
          break;
        }
      }
    }

    if (score > 0) {
      // Prefere termos mais curtos/genéricos como "Tomate", "Cenoura", "Pimentão"
      const lengthBonus = Math.max(0, 12 - cand.tokens.length * 2);
      scored.push({ label: cand.label, score: score + lengthBonus + cand.priority * 3 });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label, 'pt-BR'));

  const unique: SearchSuggestion[] = [];
  const seen = new Set<string>();
  for (const s of scored) {
    const key = normalizeText(s.label);
    if (!seen.has(key) && key !== normQuery) {
      seen.add(key);
      unique.push({ label: s.label, query: s.label });
      if (unique.length >= 4) break;
    }
  }

  return unique;
}

/**
 * Executa a pesquisa inteligente no catálogo real da Natury Frutaria.
 */
export function searchCatalog(
  rawQueryInput: string,
  selectedCategoryId: string = 'all',
  categoriesInput: ProductCategory[] = PRODUCT_CATEGORIES
): SmartSearchResult {
  const rawQuery = normalizeKeepAccents(rawQueryInput);
  const normQuery = normalizeText(rawQueryInput);

  if (!normQuery) {
    const baseCategories =
      selectedCategoryId === 'all'
        ? categoriesInput
        : categoriesInput.filter((c) => c.id === selectedCategoryId);

    const totalMatches = baseCategories.reduce((acc, c) => acc + c.items.length, 0);
    return {
      categories: baseCategories,
      totalMatches,
      usedFuzzyMatch: false,
      appliedCorrection: null,
      suggestions: [],
    };
  }

  const index = buildCatalogIndex(categoriesInput);
  const queryTokens = buildIndexedTokens(rawQueryInput);
  const categoryBuckets = new Map<
    string,
    { category: ProductCategory; categoryIndex: number; scoredItems: { item: ProductItem; score: number; itemIndex: number }[] }
  >();

  categoriesInput.forEach((cat, categoryIndex) => {
    if (selectedCategoryId === 'all' || cat.id === selectedCategoryId) {
      categoryBuckets.set(cat.id, { category: cat, categoryIndex, scoredItems: [] });
    }
  });

  let anyFuzzy = false;
  const fuzzyTokenSuggestions = new Map<string, number>();

  for (const entry of index.catalog) {
    const bucket = categoryBuckets.get(entry.categoryId);
    if (!bucket) continue;

    const match = matchProduct(entry, rawQuery, normQuery, queryTokens, index.exactVocabulary);
    if (!match) continue;

    if (match.usedFuzzy) {
      anyFuzzy = true;
      match.matchedTerms.forEach((term) => {
        fuzzyTokenSuggestions.set(term, (fuzzyTokenSuggestions.get(term) ?? 0) + match.score);
      });
    }

    bucket.scoredItems.push({
      item: entry.product,
      score: match.score,
      itemIndex: entry.itemIndex,
    });
  }

  const nonEmptyBuckets = Array.from(categoryBuckets.values()).filter(
    (b) => b.scoredItems.length > 0
  );

  // Ordena os itens dentro de cada categoria por relevância e depois as categorias por maior relevância
  const categoryResults: SmartSearchCategoryResult[] = nonEmptyBuckets
    .map((bucket) => {
      bucket.scoredItems.sort((a, b) => b.score - a.score || a.itemIndex - b.itemIndex);
      return {
        category: {
          ...bucket.category,
          items: bucket.scoredItems.map((si) => si.item),
        },
        items: bucket.scoredItems.map((si) => si.item),
        topScore: bucket.scoredItems[0]?.score ?? 0,
      };
    })
    .sort((a, b) => {
      if (b.topScore !== a.topScore) return b.topScore - a.topScore;
      const idxA = categoriesInput.findIndex((c) => c.id === a.category.id);
      const idxB = categoriesInput.findIndex((c) => c.id === b.category.id);
      return idxA - idxB;
    });

  const categories = categoryResults.map((r) => r.category);
  const totalMatches = categories.reduce((acc, c) => acc + c.items.length, 0);

  let appliedCorrection: SearchSuggestion | null = null;
  if (anyFuzzy && totalMatches > 0) {
    const firstItem = categories[0]?.items[0];
    const topFuzzyTerm = Array.from(fuzzyTokenSuggestions.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topFuzzyTerm) {
      const formatted = topFuzzyTerm.charAt(0).toUpperCase() + topFuzzyTerm.slice(1);
      appliedCorrection = { label: formatted, query: topFuzzyTerm };
    } else if (firstItem) {
      appliedCorrection = { label: firstItem.name, query: firstItem.name };
    }
  }

  const suggestions =
    totalMatches === 0
      ? findSuggestionsForQuery(normQuery, queryTokens, index.suggestionCandidates)
      : [];

  return {
    categories,
    totalMatches,
    usedFuzzyMatch: anyFuzzy,
    appliedCorrection,
    suggestions,
  };
}
