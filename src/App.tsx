import React, { useState, useEffect } from 'react';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { ProductsSection } from './components/ProductsSection.tsx';
import { QuoteSection } from './components/QuoteSection.tsx';
import { QuoteDrawer } from './components/QuoteDrawer.tsx';
import { CustomerFormModal } from './components/CustomerFormModal.tsx';
import { FloatingQuoteBar } from './components/FloatingQuoteBar.tsx';
import { WhatsAppConfigModal } from './components/WhatsAppConfigModal.tsx';
import { Footer } from './components/Footer.tsx';
import { PRODUCT_BY_ID, ProductItem } from './data/products.ts';
import { QuoteItem } from './types/quote.ts';
import { CheckCircle2, X } from 'lucide-react';

export default function App() {
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [cartAnimationKey, setCartAnimationKey] = useState(0);
  const [showFinalizedNotice, setShowFinalizedNotice] = useState(false);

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

      <Footer />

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
