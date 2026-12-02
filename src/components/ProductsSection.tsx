import React, { useState, useMemo, useRef, useEffect } from 'react';
import { PRODUCT_CATEGORIES, ProductCategory, ProductItem } from '../data/products.ts';
import { QuoteItem } from '../types/quote.ts';
import {
  calculateItemSubtotalCents,
  formatCurrencyCents,
  formatDynamicApproxDescription,
  formatSelectedQuantityDisplay,
  getSingleIncrementCents,
  isBasketProduct,
  isWeightBasedProduct,
} from '../utils/quote.ts';
import { Search, Check, Info, Plus, Minus, Truck, X, ArrowUp } from 'lucide-react';
import { searchCatalog } from '../utils/smartSearch.ts';

interface ProductsSectionProps {
  categories?: ProductCategory[];
  quoteItems: QuoteItem[];
  onToggleProduct: (product: ProductItem) => void;
  onUpdateQuantity: (productId: string, newQuantity: number) => void;
  onOpenQuote?: () => void;
}

export const ProductsSection: React.FC<ProductsSectionProps> = ({
  categories = PRODUCT_CATEGORIES,
  quoteItems,
  onToggleProduct,
  onUpdateQuantity,
  onOpenQuote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showFloatingSearch, setShowFloatingSearch] = useState(false);
  const [isFloatingSearchFocused, setIsFloatingSearchFocused] = useState(false);
  const [isRefocusingSelection, setIsRefocusingSelection] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const topSearchRef = useRef<HTMLDivElement | null>(null);
  const topInputRef = useRef<HTMLInputElement | null>(null);
  const floatingBarWrapperRef = useRef<HTMLDivElement | null>(null);
  const floatingInputRef = useRef<HTMLInputElement | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const typedFromFloatingRef = useRef(false);
  const transferFocusToFloatingRef = useRef(false);
  const lastSelectedProductIdRef = useRef<string | null>(null);
  const shouldAnchorOnClearRef = useRef(false);
  const prevSearchQueryRef = useRef('');
  const refocusTimersRef = useRef<number[]>([]);
  const lastScrollYRef = useRef<number>(
    typeof window !== 'undefined' ? window.scrollY : 0
  );
  const programmaticScrollUntilRef = useRef<number>(0);
  const upwardTravelWhileTopFocusedRef = useRef<number>(0);

  const selectedMap = useMemo(() => {
    const map = new Map<string, QuoteItem>();
    quoteItems.forEach((qi) => map.set(qi.product.id, qi));
    return map;
  }, [quoteItems]);

  const effectiveSelectedCategory =
    selectedCategory === 'all' || categories.some((c) => c.id === selectedCategory)
      ? selectedCategory
      : 'all';

  const searchResult = useMemo(() => {
    const effectiveCategory = searchQuery.trim() ? 'all' : effectiveSelectedCategory;
    return searchCatalog(searchQuery, effectiveCategory, categories);
  }, [searchQuery, effectiveSelectedCategory, categories]);

  const filteredCategories = searchResult.categories;

  const syncFloatingPositionToVisualViewport = () => {
    const wrapperEl = floatingBarWrapperRef.current;
    if (!wrapperEl) return;

    const vvOffsetTop = window.visualViewport?.offsetTop ?? 0;
    const baseTop = window.innerWidth >= 640 ? 90 : 86;
    const extraOffset = vvOffsetTop > 0 ? Math.max(0, Math.round(vvOffsetTop + 8 - baseTop)) : 0;

    wrapperEl.style.transform = extraOffset > 0 ? `translate3d(0, ${extraOffset}px, 0)` : '';
  };

  useEffect(() => {
    let rafId: number | null = null;

    const updateFloatingVisibility = () => {
      rafId = null;
      if (!topSearchRef.current || !sectionRef.current) return;

      const vvOffsetTop = window.visualViewport?.offsetTop ?? 0;

      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollYRef.current;
      lastScrollYRef.current = currentScrollY;

      const isInProgrammaticScroll = Date.now() < programmaticScrollUntilRef.current;

      const floatingIsFocused =
        Boolean(floatingInputRef.current) &&
        document.activeElement === floatingInputRef.current;
      const topIsFocused =
        Boolean(topInputRef.current) &&
        document.activeElement === topInputRef.current;

      if (scrollDelta < 0) {
        if (isInProgrammaticScroll) {
          programmaticScrollUntilRef.current = 0;
        }
        if (topIsFocused) {
          upwardTravelWhileTopFocusedRef.current += -scrollDelta;
        } else {
          upwardTravelWhileTopFocusedRef.current = 0;
        }
      } else if (scrollDelta > 8) {
        upwardTravelWhileTopFocusedRef.current = 0;
      }

      const shouldExitTopSearchOnScrollUp =
        topIsFocused &&
        !isInProgrammaticScroll &&
        upwardTravelWhileTopFocusedRef.current > 80;

      const searchRect = topSearchRef.current.getBoundingClientRect();
      const sectionRect = sectionRef.current.getBoundingClientRect();

      const passedTopSearch = searchRect.bottom - vvOffsetTop < 90;
      const insideCatalogSection =
        sectionRect.bottom > 180 || (floatingIsFocused && passedTopSearch);
      const nextVisible = passedTopSearch && insideCatalogSection;

      if (!nextVisible) {
        setIsFloatingSearchFocused(false);
        if (floatingIsFocused) {
          floatingInputRef.current?.blur();
        }
        if (!passedTopSearch && scrollDelta < 0 && topIsFocused) {
          topInputRef.current?.blur();
        }
      }

      if (shouldExitTopSearchOnScrollUp && topInputRef.current) {
        topInputRef.current.blur();
        upwardTravelWhileTopFocusedRef.current = 0;
      }

      setShowFloatingSearch(nextVisible);
      syncFloatingPositionToVisualViewport();
    };

    const handleScrollOrResize = () => {
      syncFloatingPositionToVisualViewport();
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateFloatingVisibility);
    };

    updateFloatingVisibility();
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    window.visualViewport?.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.visualViewport?.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
      window.visualViewport?.removeEventListener('scroll', handleScrollOrResize);
      window.visualViewport?.removeEventListener('resize', handleScrollOrResize);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [searchQuery, selectedCategory, filteredCategories.length]);

  useEffect(() => {
    const clearRefocusTimers = () => {
      refocusTimersRef.current.forEach((id) => window.clearTimeout(id));
      refocusTimersRef.current = [];
    };

    const prevTrimmed = prevSearchQueryRef.current.trim();
    prevSearchQueryRef.current = searchQuery;

    // Se voltou a digitar, cancela eventual transição pendente
    if (searchQuery.trim() !== '') {
      clearRefocusTimers();
      setIsRefocusingSelection(false);
    }

    // Quando o usuário limpa a barra de pesquisa após selecionar um item na busca,
    // aplica um desfoque suave e posiciona instantaneamente no último item selecionado sem rolagem visível
    if (prevTrimmed !== '' && searchQuery.trim() === '') {
      typedFromFloatingRef.current = false;
      if (shouldAnchorOnClearRef.current && lastSelectedProductIdRef.current) {
        const targetId = lastSelectedProductIdRef.current;
        shouldAnchorOnClearRef.current = false;
        clearRefocusTimers();
        setIsRefocusingSelection(true);

        const targetCatId = categories.find((cat) =>
          cat.items.some((item) => item.id === targetId)
        )?.id;
        if (selectedCategory !== 'all' && targetCatId && targetCatId !== selectedCategory) {
          setSelectedCategory('all');
        }

        const jumpTimer = window.setTimeout(() => {
          const candidates = sectionRef.current?.querySelectorAll<HTMLElement>('[data-product-id]');
          const visibleTarget = candidates
            ? Array.from(candidates).find(
                (el) =>
                  el.dataset.productId === targetId &&
                  (el.offsetParent !== null || el.getBoundingClientRect().height > 0)
              )
            : undefined;

          if (visibleTarget) {
            const targetTop = Math.max(
              0,
              window.scrollY + visibleTarget.getBoundingClientRect().top - 172
            );
            if (document.activeElement === topInputRef.current && topSearchRef.current) {
              const searchBottomAfterScroll =
                topSearchRef.current.getBoundingClientRect().bottom - (targetTop - window.scrollY);
              if (searchBottomAfterScroll < 90) {
                transferFocusToFloatingRef.current = true;
              }
            }
            programmaticScrollUntilRef.current = Date.now() + 250;
            window.scrollTo({ top: targetTop, behavior: 'instant' });
          }

          const revealTimer = window.setTimeout(() => {
            setIsRefocusingSelection(false);
          }, 80);
          refocusTimersRef.current.push(revealTimer);
        }, 120);

        refocusTimersRef.current.push(jumpTimer);
      }
      return;
    }

    if (!typedFromFloatingRef.current) return;
    typedFromFloatingRef.current = false;

    if (!sectionRef.current || !resultsTopRef.current || !topSearchRef.current) return;
    const sectionRect = sectionRef.current.getBoundingClientRect();
    const resultsRect = resultsTopRef.current.getBoundingClientRect();
    const searchRect = topSearchRef.current.getBoundingClientRect();

    // Se a lista filtrada encurtou e ficou acima da área visível, reposiciona instantaneamente abaixo da barra flutuante
    if (
      sectionRect.bottom < 280 ||
      (searchQuery.trim() && resultsRect.top < 150 && sectionRect.bottom < window.innerHeight * 0.6)
    ) {
      const minTopForFloating = Math.max(0, window.scrollY + searchRect.bottom - 76);
      const desiredTop = Math.max(0, window.scrollY + resultsRect.top - 158);
      programmaticScrollUntilRef.current = Date.now() + 250;
      window.scrollTo({
        top: Math.max(minTopForFloating, desiredTop),
        behavior: 'instant',
      });
    }
  }, [searchQuery, filteredCategories.length]);

  useEffect(() => {
    return () => {
      refocusTimersRef.current.forEach((id) => window.clearTimeout(id));
      refocusTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!showFloatingSearch) return;
    syncFloatingPositionToVisualViewport();

    const shouldTransfer =
      transferFocusToFloatingRef.current || document.activeElement === topInputRef.current;
    transferFocusToFloatingRef.current = false;

    const floatingEl = floatingInputRef.current;
    if (shouldTransfer && floatingEl && document.activeElement === topInputRef.current) {
      floatingEl.focus({ preventScroll: true });
      const len = floatingEl.value.length;
      floatingEl.setSelectionRange(len, len);
    }
  }, [showFloatingSearch]);

  const handleTopSearchActivate = () => {
    upwardTravelWhileTopFocusedRef.current = 0;
    lastScrollYRef.current = window.scrollY;

    const targetEl = !searchQuery.trim()
      ? document.getElementById('categoria-frutas') ?? resultsTopRef.current
      : resultsTopRef.current;
    if (!targetEl) return;

    const targetTop = Math.max(0, window.scrollY + targetEl.getBoundingClientRect().top - 154);
    if (window.scrollY < targetTop - 24) {
      programmaticScrollUntilRef.current = Date.now() + 900;
      transferFocusToFloatingRef.current = true;
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  };

  const scrollToTopSearch = () => {
    setIsFloatingSearchFocused(false);
    if (document.activeElement === floatingInputRef.current) {
      floatingInputRef.current?.blur();
    }
    if (!topSearchRef.current) return;
    transferFocusToFloatingRef.current = false;
    programmaticScrollUntilRef.current = Date.now() + 900;
    const targetTop = Math.max(0, window.scrollY + topSearchRef.current.getBoundingClientRect().top - 100);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const isSideButtonAttentionActive = showFloatingSearch && isFloatingSearchFocused;

  const handleProductToggle = (item: ProductItem) => {
    const wasSelected = selectedMap.has(item.id);
    if (!wasSelected) {
      lastSelectedProductIdRef.current = item.id;
      if (searchQuery.trim()) {
        shouldAnchorOnClearRef.current = true;
      }
    } else if (lastSelectedProductIdRef.current === item.id) {
      shouldAnchorOnClearRef.current = false;
    }
    onToggleProduct(item);
  };

  const handleQuantityChange = (productId: string, newQuantity: number) => {
    lastSelectedProductIdRef.current = productId;
    if (searchQuery.trim()) {
      shouldAnchorOnClearRef.current = true;
    }
    onUpdateQuantity(productId, newQuantity);
  };

  const renderInlineStepper = (selectedItem: QuoteItem) => (
    <div
      className="inline-flex items-center rounded-lg border border-[#B8CBC0] bg-white p-0.5 mt-2 shadow-2xs"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleQuantityChange(selectedItem.product.id, selectedItem.quantity - 1);
        }}
        disabled={selectedItem.quantity <= 1}
        className="w-7 h-7 flex items-center justify-center rounded-md text-[#003D27] hover:bg-[#F5F7F5] disabled:opacity-30 transition-colors"
        aria-label={`Diminuir quantidade de ${selectedItem.product.name}`}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="min-w-[2rem] px-1 text-center font-bold text-xs text-[#003D27] tabular-nums">
        {selectedItem.quantity}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleQuantityChange(selectedItem.product.id, selectedItem.quantity + 1);
        }}
        className="w-7 h-7 flex items-center justify-center rounded-md text-[#003D27] hover:bg-[#F5F7F5] transition-colors"
        aria-label={`Aumentar quantidade de ${selectedItem.product.name}`}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <section
      ref={sectionRef}
      id="produtos"
      className="relative w-full overflow-x-clip py-12 sm:py-20 bg-[#F5F7F5] border-b border-[#DCE5DF]"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Section Title */}
        <div className="text-center max-w-3xl mx-auto mb-7 sm:mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F28C28] mb-2">
            Catálogo Oficial NATURI
          </p>
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-heading font-black text-[#003D27] tracking-tight text-balance">
            Tabela de <span className="text-[#079447]">Produtos</span>
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#355346] font-medium px-1">
            Monte o Seu orçamento e finalize nos enviando no WhatsApp
          </p>
        </div>

        {/* Helpful Interaction Banner */}
        <div className="mb-5 sm:mb-6 max-w-3xl mx-auto px-3.5 sm:px-4 py-3 bg-white border border-[#D4E2D9] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#1F3D2E] shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <Info className="w-4 h-4 sm:w-5 sm:h-5 text-[#F28C28] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong className="text-[#003D27]">Como funciona:</strong> Frete de R$ 10,00 para compras abaixo de R$ 100,00. <strong className="text-[#079447]">Frete grátis</strong> a partir de R$ 100,00 ou ao incluir qualquer <strong className="text-[#F28C28]">Cesta</strong>.
            </span>
          </div>
          {quoteItems.length > 0 && onOpenQuote && (
            <button
              type="button"
              onClick={onOpenQuote}
              className="w-full sm:w-auto px-4 py-2 bg-[#079447] hover:bg-[#20B65B] text-white font-bold rounded-lg text-xs uppercase tracking-wider shrink-0 transition-colors text-center"
            >
              Ver {quoteItems.length} {quoteItems.length === 1 ? 'item' : 'itens'} selecionados
            </button>
          )}
        </div>

        {/* Search & Category Quick Filter Bar */}
        <div className="mb-8 sm:mb-10 bg-white p-3.5 sm:p-5 rounded-2xl border border-[#D4E2D9] shadow-xs space-y-3.5 sm:space-y-4">
          <div ref={topSearchRef} className="relative w-full">
            <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-[#4A685A]" />
            <input
              ref={topInputRef}
              type="text"
              placeholder="Buscar cesta, fruta, verdura, carne, tempero..."
              value={searchQuery}
              onFocus={handleTopSearchActivate}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-10 sm:pl-12 ${
                searchQuery ? 'pr-20' : 'pr-4'
              } py-3 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:ring-2 focus:ring-[#079447]/20 focus:bg-white rounded-xl text-base text-[#0F291E] placeholder:text-[#5C786B] transition-colors outline-none`}
            />
            {searchQuery && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-1 text-xs font-bold text-[#003D27] hover:text-[#079447] bg-white rounded-md border border-[#CBDAD1]"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                effectiveSelectedCategory === 'all'
                  ? 'bg-[#003D27] text-white shadow-xs'
                  : 'bg-[#F5F7F5] text-[#284739] hover:bg-[#E4EFE8] hover:text-[#003D27]'
              }`}
            >
              Todos
            </button>
            {categories.map((cat) => (
              <button
                type="button"
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  effectiveSelectedCategory === cat.id
                    ? 'bg-[#079447] text-white shadow-xs'
                    : 'bg-[#F5F7F5] text-[#284739] hover:bg-[#E4EFE8] hover:text-[#003D27]'
                }`}
              >
                {cat.badge}
              </button>
            ))}
          </div>
        </div>

        <div ref={resultsTopRef} />

        {/* Subtle Fuzzy Search Hint (only when typo tolerance matched) */}
        {searchQuery.trim() &&
          filteredCategories.length > 0 &&
          searchResult.usedFuzzyMatch &&
          searchResult.appliedCorrection && (
            <div className="mb-5 px-4 py-2.5 bg-white border border-[#D4E2D9] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#355346]">
              <span>
                Mostrando resultados aproximados para{' '}
                <strong className="text-[#003D27]">&ldquo;{searchQuery.trim()}&rdquo;</strong>.
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery(searchResult.appliedCorrection!.query)}
                className="text-xs font-bold text-[#079447] hover:text-[#003D27] underline underline-offset-2 transition-colors"
              >
                Buscar por &ldquo;{searchResult.appliedCorrection.label}&rdquo;
              </button>
            </div>
          )}

        {/* Empty Search State */}
        {filteredCategories.length === 0 && (
          <div className="py-12 px-4 text-center bg-white rounded-2xl border border-[#D4E2D9]">
            <p className="text-[#003D27] text-base font-bold">
              Nenhum produto encontrado para &ldquo;{searchQuery.trim()}&rdquo;.
            </p>
            <p className="mt-1.5 text-sm text-[#4A685A]">
              Verifique a ortografia ou tente buscar pelo nome da fruta, verdura, carne ou categoria.
            </p>

            {searchResult.suggestions.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-xs font-semibold text-[#4A685A]">Você quis dizer:</span>
                {searchResult.suggestions.map((suggestion) => (
                  <button
                    key={suggestion.label}
                    type="button"
                    onClick={() => setSearchQuery(suggestion.query)}
                    className="px-3 py-1.5 bg-[#F5F7F5] hover:bg-[#E4EFE8] text-[#003D27] border border-[#CBDAD1] rounded-lg text-xs font-bold transition-colors"
                  >
                    {suggestion.label}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="px-5 py-2.5 bg-[#079447] hover:bg-[#20B65B] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
              >
                Exibir catálogo completo
              </button>
            </div>
          </div>
        )}

        {/* Product Tables Grid */}
        <div
          className={`grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-start transition-[filter,opacity] duration-200 ease-out motion-reduce:transition-none ${
            isRefocusingSelection
              ? 'blur-[6px] opacity-40 motion-reduce:blur-none'
              : 'blur-0 opacity-100'
          }`}
        >
          {filteredCategories.map((category) => {
            const isBasketCategory = category.id === 'cestas';

            return (
              <div
                key={category.id}
                id={`categoria-${category.id}`}
                className={`min-w-0 w-full overflow-hidden rounded-2xl bg-white border border-[#D4E2D9] shadow-sm ${
                  isBasketCategory ? 'lg:col-span-2' : ''
                }`}
              >
                {/* Category Header */}
                <div className="bg-[#003D27] px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 border-b-2 border-[#F28C28]">
                  <h3 className="text-base sm:text-lg font-heading font-bold tracking-wide uppercase text-white">
                    {category.title}
                  </h3>
                  <span className="text-xs font-semibold text-[#D7EDE0] tabular-nums shrink-0">
                    {category.items.length} {category.items.length === 1 ? 'item' : 'itens'}
                  </span>
                </div>

                {/* Informative banner inside Cestas */}
                {isBasketCategory && (
                  <div className="px-4 sm:px-5 py-2.5 bg-[#E6F7ED] border-b border-[#079447]/25 flex items-start sm:items-center gap-2 text-xs font-semibold text-[#003D27]">
                    <Truck className="w-4 h-4 text-[#079447] shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      Ao adicionar qualquer cesta ao pedido, o <strong>frete é 100% grátis</strong> automaticamente! Itens abaixo são fechados (a lista detalhada é apenas informativa).
                    </span>
                  </div>
                )}

                {/* Mobile View (< sm): Zero horizontal clipping */}
                <div className="sm:hidden">
                  <div className="bg-[#F5F7F5] px-4 py-2.5 flex items-center justify-between gap-2 text-[11px] font-bold tracking-wider uppercase text-[#284739] border-b border-[#DCE5DF]">
                    <span>Produto</span>
                    <span className="text-right">Medida · Valor</span>
                  </div>

                  <div className="divide-y divide-[#E6EDE8]">
                    {category.items.map((item, index) => {
                      const isAlternate = index % 2 === 1;
                      const selectedItem = selectedMap.get(item.id);
                      const isSelected = Boolean(selectedItem);
                      const isWeight = isWeightBasedProduct(item);
                      const isBasket = isBasketProduct(item);
                      const incrementCents = getSingleIncrementCents(item);
                      const itemSubtotalCents = selectedItem
                        ? calculateItemSubtotalCents(selectedItem)
                        : incrementCents;
                      const dynamicApproxNote = formatDynamicApproxDescription(
                        item,
                        selectedItem?.quantity
                      );

                      return (
                        <div
                          role="button"
                          tabIndex={0}
                          key={item.id}
                          data-product-id={item.id}
                          onClick={() => handleProductToggle(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleProductToggle(item);
                            }
                          }}
                          className={`w-full text-left px-3.5 py-3 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#E6F7ED]'
                              : isAlternate
                              ? 'bg-[#F5F7F5]/65'
                              : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div
                              className={`w-5 h-5 mt-0.5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-[#079447] border border-[#079447] text-white'
                                  : 'border-2 border-[#B8CBC0] bg-white text-transparent'
                              }`}
                            >
                              <Check
                                className={`w-3.5 h-3.5 stroke-[3] ${
                                  isSelected ? 'opacity-100' : 'opacity-0'
                                }`}
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm leading-snug break-words ${
                                  isSelected
                                    ? 'text-[#003D27] font-bold'
                                    : 'text-[#0F291E] font-medium'
                                }`}
                              >
                                {item.name}
                                {isSelected && selectedItem && (
                                  <span className="ml-1.5 text-xs font-bold text-[#079447] tabular-nums">
                                    ({formatSelectedQuantityDisplay(selectedItem)})
                                  </span>
                                )}
                              </div>

                              {isWeight && (
                                <div className="text-[11px] font-medium text-[#4A685A] mt-0.5 tabular-nums">
                                  A partir de {item.unit} Uma Seleção ({formatCurrencyCents(incrementCents)})
                                </div>
                              )}

                              {dynamicApproxNote && (
                                <div className="text-[11px] font-medium text-[#079447] mt-0.5 tabular-nums">
                                  {dynamicApproxNote}
                                </div>
                              )}

                              {isBasket && item.descriptionItems && (
                                <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#355346] list-disc pl-4">
                                  {item.descriptionItems.map((desc) => (
                                    <li key={desc}>{desc}</li>
                                  ))}
                                </ul>
                              )}

                              {isSelected && selectedItem && renderInlineStepper(selectedItem)}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-sm font-bold tabular-nums block text-[#079447]">
                              {isSelected
                                ? formatCurrencyCents(itemSubtotalCents)
                                : isWeight
                                ? formatCurrencyCents(incrementCents)
                                : item.price}
                            </span>
                            <span className="text-[11px] font-medium text-[#4A685A] block tabular-nums">
                              {isWeight ? item.price : item.unit}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tablet / Desktop View (>= sm): Full 3-column Table */}
                <div className="hidden sm:block w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5F7F5] text-[#284739] text-xs font-bold tracking-wider uppercase border-b border-[#DCE5DF]">
                        <th scope="col" className="py-3 px-5 text-left">
                          Produto
                        </th>
                        <th scope="col" className="py-3 px-3 text-center">
                          Unidade / Peso
                        </th>
                        <th scope="col" className="py-3 px-5 text-right">
                          Preço
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {category.items.map((item, index) => {
                        const isAlternate = index % 2 === 1;
                        const selectedItem = selectedMap.get(item.id);
                        const isSelected = Boolean(selectedItem);
                        const isWeight = isWeightBasedProduct(item);
                        const isBasket = isBasketProduct(item);
                        const incrementCents = getSingleIncrementCents(item);
                        const itemSubtotalCents = selectedItem
                          ? calculateItemSubtotalCents(selectedItem)
                          : incrementCents;
                        const dynamicApproxNote = formatDynamicApproxDescription(
                          item,
                          selectedItem?.quantity
                        );

                        return (
                          <tr
                            key={item.id}
                            data-product-id={item.id}
                            onClick={() => handleProductToggle(item)}
                            className={`cursor-pointer border-b transition-colors select-none ${
                              isSelected
                                ? 'bg-[#E6F7ED] border-[#079447]/40 hover:bg-[#D8F2E3]'
                                : isAlternate
                                ? 'bg-[#F5F7F5]/65 border-[#E6EDE8] hover:bg-[#EBF4EE]'
                                : 'bg-white border-[#E6EDE8] hover:bg-[#EBF4EE]'
                            }`}
                            title={
                              isSelected
                                ? 'Clique para remover do orçamento'
                                : 'Clique para adicionar ao orçamento'
                            }
                          >
                            <td className="py-3.5 px-5 text-left text-[15px] align-top">
                              <div className="flex items-start gap-3">
                                <div
                                  className={`w-5 h-5 mt-0.5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-[#079447] border border-[#079447] text-white'
                                      : 'border-2 border-[#B8CBC0] bg-white text-transparent'
                                  }`}
                                >
                                  <Check
                                    className={`w-3.5 h-3.5 stroke-[3] ${
                                      isSelected ? 'opacity-100' : 'opacity-0'
                                    }`}
                                  />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-1.5">
                                    <span
                                      className={
                                        isSelected
                                          ? 'text-[#003D27] font-bold'
                                          : 'text-[#0F291E] font-medium'
                                      }
                                    >
                                      {item.name}
                                    </span>

                                    {isSelected && selectedItem && (
                                      <span className="text-xs font-bold text-[#079447] tabular-nums">
                                        ({formatSelectedQuantityDisplay(selectedItem)})
                                      </span>
                                    )}
                                  </div>

                                  {isWeight && (
                                    <div className="text-xs text-[#4A685A] font-medium mt-0.5 tabular-nums">
                                      A partir de {item.unit} Uma Seleção ({formatCurrencyCents(incrementCents)})
                                    </div>
                                  )}

                                  {dynamicApproxNote && (
                                    <div className="text-[11px] text-[#079447] font-medium mt-0.5 tabular-nums">
                                      {dynamicApproxNote}
                                    </div>
                                  )}

                                  {isBasket && item.descriptionItems && (
                                    <ul className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-[#355346] list-disc pl-4">
                                      {item.descriptionItems.map((desc) => (
                                        <li key={desc}>{desc}</li>
                                      ))}
                                    </ul>
                                  )}

                                  {isSelected && selectedItem && renderInlineStepper(selectedItem)}
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 text-center text-sm text-[#355346] font-semibold whitespace-nowrap tabular-nums align-top">
                              {item.unit}
                            </td>

                            <td className="py-3.5 px-5 text-right whitespace-nowrap tabular-nums align-top">
                              <span className="text-[15px] font-bold text-[#079447] block">
                                {isSelected
                                  ? formatCurrencyCents(itemSubtotalCents)
                                  : item.price}
                              </span>
                              {isSelected && isWeight && (
                                <span className="text-[11px] font-medium text-[#4A685A] block">
                                  {item.price}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Responsive Floating Search Bar when scrolling down inside the catalog */}
      {showFloatingSearch && (
        <div
          ref={floatingBarWrapperRef}
          className="fixed top-[86px] sm:top-[90px] left-0 right-0 z-20 px-2.5 sm:px-6 pointer-events-none will-change-transform"
        >
          <div className="w-full max-w-2xl mx-auto pointer-events-auto bg-white border-2 border-[#079447] ring-4 ring-[#079447]/15 shadow-[0_10px_28px_-6px_rgba(0,61,39,0.28)] rounded-2xl p-1.5 sm:p-2 flex items-center gap-1.5 sm:gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#079447] stroke-[2.4] pointer-events-none" />
              <input
                ref={floatingInputRef}
                type="text"
                placeholder="Buscar produto no catálogo..."
                aria-label="Pesquisar produto no catálogo"
                value={searchQuery}
                onFocus={() => {
                  setIsFloatingSearchFocused(true);
                  lastScrollYRef.current = window.scrollY;
                  window.requestAnimationFrame(syncFloatingPositionToVisualViewport);
                }}
                onBlur={() => {
                  setIsFloatingSearchFocused(false);
                  window.requestAnimationFrame(syncFloatingPositionToVisualViewport);
                }}
                onChange={(e) => {
                  typedFromFloatingRef.current = true;
                  setSearchQuery(e.target.value);
                }}
                className={`w-full pl-9 ${
                  searchQuery ? 'pr-9 sm:pr-20' : 'pr-3'
                } py-2 sm:py-2.5 bg-[#F2F8F4] border border-[#079447]/45 focus:border-[#079447] focus:ring-2 focus:ring-[#079447]/25 focus:bg-white rounded-xl text-base sm:text-sm font-medium text-[#003D27] placeholder:text-[#355346] transition-colors outline-none`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    typedFromFloatingRef.current = true;
                    setSearchQuery('');
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-bold text-[#003D27] hover:text-[#079447] bg-white rounded-md border border-[#CBDAD1] flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5 sm:hidden" />
                  <span className="hidden sm:inline">Limpar</span>
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-lg bg-[#E6F7ED] text-[#003D27] text-xs font-bold tabular-nums shrink-0 border border-[#079447]/25">
                {searchResult.totalMatches}{' '}
                {searchResult.totalMatches === 1 ? 'item' : 'itens'}
              </span>
            )}

            <button
              type="button"
              onClick={scrollToTopSearch}
              title="Voltar ao topo do catálogo e categorias"
              aria-label="Voltar ao topo do catálogo e categorias"
              className={`px-2.5 sm:px-3 py-2 sm:py-2.5 bg-[#003D27] hover:bg-[#079447] text-white rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 transition-colors ${
                isSideButtonAttentionActive ? 'animate-side-button-attention' : ''
              }`}
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Categorias</span>
            </button>
          </div>
        </div>
      )}
      {/* Soft Blur Backdrop Veil during search-clear refocus to prevent visual scroll strain */}
      {isRefocusingSelection && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-10 bg-[#F5F7F5]/45 backdrop-blur-sm pointer-events-none transition-opacity duration-150 motion-reduce:hidden"
        />
      )}
    </section>
  );
};
