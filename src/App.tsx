import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { ProductsSection } from './components/ProductsSection.tsx';
import { QuoteSection } from './components/QuoteSection.tsx';
import { QuoteDrawer } from './components/QuoteDrawer.tsx';
import { CustomerFormModal } from './components/CustomerFormModal.tsx';
import { FloatingQuoteBar } from './components/FloatingQuoteBar.tsx';
import { WhatsAppConfigModal } from './components/WhatsAppConfigModal.tsx';
import { AdminPanelModal } from './components/AdminPanelModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Footer } from './components/Footer.tsx';
import { PRODUCT_BY_ID, PRODUCT_CATEGORIES, ProductItem } from './data/products.ts';
import { QuoteItem } from './types/quote.ts';
import {
  applyCatalogOverrides,
  CatalogOverridesMap,
  fetchCatalogOverrides,
} from './utils/catalogOverrides.ts';
import { CheckCircle2, X } from 'lucide-react';

function AppContent() {
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#admin'
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [cartAnimationKey, setCartAnimationKey] = useState(0);
  const [showFinalizedNotice, setShowFinalizedNotice] = useState(false);

  const [catalogOverrides, setCatalogOverrides] = useState<CatalogOverridesMap>({});
  const [firebaseStatusOk, setFirebaseStatusOk] = useState(true);

  const effectiveCatalog = useMemo(
    () => applyCatalogOverrides(PRODUCT_CATEGORIES, catalogOverrides),
    [catalogOverrides]
  );

  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>(() => {
    try {
      const saved = localStorage.getItem('naturi_quote_items');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((entry) => {
          const id = entry?.product?.id;
          const freshProduct = typeof id === 'string' ? PRODUCT_BY_ID.get(id) : undefined;
          const qty = typeof entry?.quantity === 'number' ? Math.floor(entry.quantity) : 0;
          if (!freshProduct || qty < 1) return null;
          return { product: freshProduct, quantity: qty } satisfies QuoteItem;
        })
        .filter((item): item is QuoteItem => item !== null);
    } catch {
      return [];
    }
  });

  // Single Firestore read on startup (`catalog_overrides/main`) with silent fallback to source catalog
  useEffect(() => {
    let active = true;
    void fetchCatalogOverrides().then((res) => {
      if (!active) return;
      setFirebaseStatusOk(res.fromFirebase);
      if (res.fromFirebase && Object.keys(res.overrides).length > 0) {
        setCatalogOverrides(res.overrides);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Support #admin hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setAdminModalOpen(true);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Keep quote items synchronized with effective prices and remove inactivated items
  useEffect(() => {
    setQuoteItems((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next: QuoteItem[] = [];

      for (const item of prev) {
        const updatedProduct = effectiveCatalog.productById.get(item.product.id);
        if (!updatedProduct) {
          changed = true;
          continue;
        }
        if (updatedProduct.priceCents !== item.product.priceCents || updatedProduct.price !== item.product.price) {
          changed = true;
          next.push({ ...item, product: updatedProduct });
        } else {
          next.push(item);
        }
      }

      return changed ? next : prev;
    });
  }, [effectiveCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem('naturi_quote_items', JSON.stringify(quoteItems));
    } catch {
      // ignore
    }
  }, [quoteItems]);

  useEffect(() => {
    if (!showFinalizedNotice) return;
    const timer = window.setTimeout(() => {
      setShowFinalizedNotice(false);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [showFinalizedNotice]);

  const handleToggleProduct = (product: ProductItem) => {
    const exists = quoteItems.some((item) => item.product.id === product.id);
    if (!exists) {
      setCartAnimationKey((k) => k + 1);
      setShowFinalizedNotice(false);
    }
    setQuoteItems((prev) => {
      if (prev.some((item) => item.product.id === product.id)) {
        return prev.filter((item) => item.product.id !== product.id);
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (productId: string, newQuantity: number) => {
    if (isNaN(newQuantity)) return;
    const validQty = Math.max(1, Math.floor(newQuantity));
    setQuoteItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity: validQty } : item
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setQuoteItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleClearAll = () => {
    setQuoteItems([]);
  };

  const handleQuoteFinalized = () => {
    setQuoteItems([]);
    setIsCustomerModalOpen(false);
    setIsDrawerOpen(false);
    setShowFinalizedNotice(true);
  };

  const handleCloseAdmin = () => {
    setAdminModalOpen(false);
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F5F7F5] text-[#0F291E] flex flex-col selection:bg-[#079447] selection:text-white">
      <Header
        onOpenWhatsAppConfig={() => setConfigModalOpen(true)}
        quoteCount={quoteItems.length}
        cartAnimationKey={cartAnimationKey}
        onOpenQuote={() => setIsDrawerOpen(true)}
      />

      <main className="flex-1 w-full max-w-full overflow-x-clip">
        <Hero onOpenWhatsAppConfig={() => setConfigModalOpen(true)} />

        <ProductsSection
          categories={effectiveCatalog.categories}
          quoteItems={quoteItems}
          onToggleProduct={handleToggleProduct}
          onUpdateQuantity={handleUpdateQuantity}
          onOpenQuote={() => setIsDrawerOpen(true)}
        />

        <QuoteSection
          quoteItems={quoteItems}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClearAll={handleClearAll}
          onOpenCustomerForm={() => setIsCustomerModalOpen(true)}
        />
      </main>

      <Footer onOpenAdmin={() => setAdminModalOpen(true)} />

      <FloatingQuoteBar
        quoteItems={quoteItems}
        cartAnimationKey={cartAnimationKey}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onOpenCustomerForm={() => setIsCustomerModalOpen(true)}
      />

      <QuoteDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        quoteItems={quoteItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearAll={handleClearAll}
        onOpenCustomerForm={() => setIsCustomerModalOpen(true)}
      />

      <CustomerFormModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        quoteItems={quoteItems}
        onQuoteFinalized={handleQuoteFinalized}
      />

      <WhatsAppConfigModal
        isOpen={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
      />

      <AdminPanelModal
        isOpen={adminModalOpen}
        onClose={handleCloseAdmin}
        activeOverrides={catalogOverrides}
        onOverridesSaved={(saved) => {
          setCatalogOverrides(saved);
          setFirebaseStatusOk(true);
        }}
        firebaseStatusOk={firebaseStatusOk}
      />

      {showFinalizedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-lg z-50 bg-[#003D27] text-white border border-[#20B65B]/50 rounded-2xl shadow-xl px-4 py-3 flex items-center gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-[#20B65B] shrink-0" />
          <p className="text-xs sm:text-sm font-medium text-[#E6F7ED] flex-1">
            Orçamento finalizado! Sua lista foi limpa e já está pronta para uma nova compra.
          </p>
          <button
            type="button"
            onClick={() => setShowFinalizedNotice(false)}
            className="p-1 text-white/75 hover:text-white rounded-lg hover:bg-white/10 transition-colors shrink-0"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
