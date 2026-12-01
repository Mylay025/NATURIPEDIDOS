import React, { useState } from 'react';
import { Logo } from './Logo.tsx';
import { Menu, X, ArrowRight, ShoppingCart } from 'lucide-react';
import { WHATSAPP_NUMBER, DEFAULT_WHATSAPP_MESSAGE, getWhatsAppUrl } from '../config/whatsapp.ts';

interface HeaderProps {
  onOpenWhatsAppConfig?: () => void;
  quoteCount?: number;
  cartAnimationKey?: number;
  onOpenQuote?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenWhatsAppConfig,
  quoteCount = 0,
  cartAnimationKey = 0,
  onOpenQuote,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNumber =
    WHATSAPP_NUMBER ||
    (typeof window !== 'undefined' ? localStorage.getItem('naturi_whatsapp_number') || '' : '');
  const isWhatsAppConfigured = Boolean(currentNumber.trim().replace(/\D/g, ''));
  const whatsAppUrl = isWhatsAppConfigured ? getWhatsAppUrl(currentNumber, DEFAULT_WHATSAPP_MESSAGE) : null;

  const handleWhatsAppClick = (e: React.MouseEvent) => {
    if (!isWhatsAppConfigured) {
      e.preventDefault();
      if (onOpenWhatsAppConfig) {
        onOpenWhatsAppConfig();
      }
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-[#003D27] border-b border-[#079447]/40 shadow-md">
      {/* Subtle orange accent hairline */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#079447] via-[#F28C28] to-[#079447]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 sm:gap-6 md:gap-8 h-20">
          {/* Zone 1: Prominent NATURI Brand */}
          <a href="#" className="flex items-center shrink-0 hover:opacity-95 transition-opacity">
            <Logo size="md" variant="on-dark" imageSrc="/assets/aistudio/logo__2__f0d82ee9.jpg" />
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold tracking-wide text-[#E6F2EC]">
            <a
              href="#produtos"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-2 border-b-2 border-transparent hover:border-[#F28C28]"
            >
              Produtos
            </a>

            <a
              href="#orcamento"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-2 border-b-2 border-transparent hover:border-[#F28C28] flex items-center gap-1.5"
            >
              <span>Meu Orçamento</span>
              {quoteCount > 0 && (
                <span className="text-[#F28C28] font-bold tabular-nums">({quoteCount})</span>
              )}
            </a>

            <a
              href={isWhatsAppConfigured && whatsAppUrl ? whatsAppUrl : '#contato'}
              onClick={handleWhatsAppClick}
              target={isWhatsAppConfigured ? '_blank' : undefined}
              rel={isWhatsAppConfigured ? 'noopener noreferrer' : undefined}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-2 border-b-2 border-transparent hover:border-[#F28C28]"
            >
              Contato
            </a>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            {quoteCount > 0 && onOpenQuote && (
              <button
                type="button"
                onClick={onOpenQuote}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
                title="Abrir lista de orçamento"
              >
                <ShoppingCart
                  key={`header-cart-${cartAnimationKey}`}
                  className={`w-4 h-4 text-[#F28C28] ${
                    cartAnimationKey > 0 ? 'animate-cart-wiggle' : ''
                  }`}
                />
                <span className="tabular-nums">Lista ({quoteCount})</span>
              </button>
            )}
          </div>

          {/* Mobile Triggers */}
          <div className="flex md:hidden items-center gap-2">
            {quoteCount > 0 && onOpenQuote && (
              <button
                type="button"
                onClick={onOpenQuote}
                className="relative p-2.5 text-white bg-white/10 border border-white/20 rounded-lg"
                aria-label="Abrir orçamento"
              >
                <ShoppingCart
                  key={`mobile-cart-${cartAnimationKey}`}
                  className={`w-5 h-5 text-[#F28C28] ${
                    cartAnimationKey > 0 ? 'animate-cart-wiggle' : ''
                  }`}
                />
                <span
                  key={`mobile-badge-${cartAnimationKey}`}
                  className={`absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#F28C28] text-white text-[11px] font-bold flex items-center justify-center tabular-nums ${
                    cartAnimationKey > 0 ? 'animate-cart-badge-pop' : ''
                  }`}
                >
                  {quoteCount}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 text-white hover:bg-white/10 rounded-lg border border-white/20 transition-colors"
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/15 bg-[#003D27] px-6 py-5 space-y-4">
          <nav className="flex flex-col space-y-2">
            <a
              href="#produtos"
              onClick={() => setMobileMenuOpen(false)}
              className="text-base font-bold text-white hover:text-[#20B65B] py-2.5 border-b border-white/10 flex items-center justify-between"
            >
              <span>Produtos</span>
              <ArrowRight className="w-4 h-4 text-[#F28C28]" />
            </a>

            <a
              href="#orcamento"
              onClick={() => setMobileMenuOpen(false)}
              className="text-base font-bold text-white hover:text-[#20B65B] py-2.5 border-b border-white/10 flex items-center justify-between"
            >
              <span>Meu Orçamento {quoteCount > 0 ? `(${quoteCount})` : ''}</span>
              <ArrowRight className="w-4 h-4 text-[#F28C28]" />
            </a>
          </nav>
        </div>
      )}
    </header>
  );
};
