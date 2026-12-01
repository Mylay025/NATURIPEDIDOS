import React from 'react';
import { QuoteItem } from '../types/quote.ts';
import {
  calculateGrandTotalCents,
  calculateShippingCents,
  calculateTotalUnits,
  formatCurrencyCents,
} from '../utils/quote.ts';
import { ShoppingCart, Send } from 'lucide-react';

interface FloatingQuoteBarProps {
  quoteItems: QuoteItem[];
  cartAnimationKey?: number;
  onOpenDrawer: () => void;
  onOpenCustomerForm?: () => void;
}

export const FloatingQuoteBar: React.FC<FloatingQuoteBarProps> = ({
  quoteItems,
  cartAnimationKey = 0,
  onOpenDrawer,
  onOpenCustomerForm,
}) => {
  if (quoteItems.length === 0) return null;

  const shippingCents = calculateShippingCents(quoteItems);
  const grandTotalCents = calculateGrandTotalCents(quoteItems);
  const totalUnits = calculateTotalUnits(quoteItems);

  const handleSend = () => {
    if (onOpenCustomerForm) {
      onOpenCustomerForm();
    } else {
      onOpenDrawer();
    }
  };

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-6 sm:right-auto z-40 max-w-md">
      <div className="bg-[#003D27] border border-[#20B65B]/50 rounded-2xl p-2.5 sm:p-3 shadow-xl flex items-center justify-between gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex items-center gap-2.5 sm:gap-3 text-left hover:opacity-95 transition-opacity flex-1 min-w-0"
        >
          <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <ShoppingCart
              key={`floating-cart-${cartAnimationKey}`}
              className={`w-4 h-4 sm:w-5 sm:h-5 text-[#F28C28] ${
                cartAnimationKey > 0 ? 'animate-cart-wiggle' : ''
              }`}
            />
            <span
              key={`floating-badge-${cartAnimationKey}`}
              className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] sm:min-w-[20px] sm:h-5 px-1 rounded-full bg-[#F28C28] text-white font-bold text-[10px] flex items-center justify-center border-2 border-[#003D27] tabular-nums ${
                cartAnimationKey > 0 ? 'animate-cart-badge-pop' : ''
              }`}
            >
              {totalUnits}
            </span>
          </div>

          <div className="min-w-0 leading-tight">
            <div className="text-[11px] text-[#D7EDE0] font-medium">
              {quoteItems.length} {quoteItems.length === 1 ? 'item' : 'itens'} ·{' '}
              {shippingCents === 0 ? 'Frete Grátis' : `Frete ${formatCurrencyCents(shippingCents)}`}
            </div>
            <div className="text-xs sm:text-base font-heading font-black text-white tabular-nums mt-0.5">
              {formatCurrencyCents(grandTotalCents)}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="px-2.5 sm:px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-[11px] sm:text-xs font-bold uppercase rounded-lg border border-white/20 transition-colors whitespace-nowrap"
          >
            Ver Lista
          </button>

          <button
            type="button"
            onClick={handleSend}
            className="px-3 sm:px-4 py-2 bg-[#079447] hover:bg-[#20B65B] text-white text-xs font-heading font-bold uppercase rounded-lg flex items-center gap-1.5 shadow-sm transition-colors active:scale-95 whitespace-nowrap"
            title="Enviar orçamento"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};
