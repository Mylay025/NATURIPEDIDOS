import React, { useState } from 'react';
import { QuoteItem } from '../types/quote.ts';
import {
  calculateGrandTotalCents,
  calculateItemSubtotalCents,
  calculateShippingCents,
  calculateSubtotalCents,
  calculateTotalUnits,
  formatCurrencyCents,
  formatDynamicApproxDescription,
  formatSelectedQuantityDisplay,
  generateWhatsAppMessage,
  getRemainingForFreeShippingCents,
  hasBasketItem,
  isBasketProduct,
  isWeightBasedProduct,
} from '../utils/quote.ts';
import {
  X,
  Trash2,
  Plus,
  Minus,
  Send,
  Copy,
  Check,
  ShoppingCart,
  PackageX,
  AlertCircle,
  Truck,
} from 'lucide-react';

interface QuoteDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  quoteItems: QuoteItem[];
  onUpdateQuantity: (productId: string, newQuantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearAll: () => void;
  onOpenCustomerForm?: () => void;
}

export const QuoteDrawer: React.FC<QuoteDrawerProps> = ({
  isOpen,
  onClose,
  quoteItems,
  onUpdateQuantity,
  onRemoveItem,
  onClearAll,
  onOpenCustomerForm,
}) => {
  const [copied, setCopied] = useState(false);
  const [warning, setWarning] = useState(false);

  if (!isOpen) return null;

  const subtotalCents = calculateSubtotalCents(quoteItems);
  const shippingCents = calculateShippingCents(quoteItems);
  const grandTotalCents = calculateGrandTotalCents(quoteItems);
  const totalUnits = calculateTotalUnits(quoteItems);
  const basketIncluded = hasBasketItem(quoteItems);
  const remainingFreeShippingCents = getRemainingForFreeShippingCents(quoteItems);

  const handleCopy = () => {
    if (quoteItems.length === 0) return;
    const msg = generateWhatsAppMessage(quoteItems);
    navigator.clipboard.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSend = (e: React.MouseEvent) => {
    e.preventDefault();
    if (quoteItems.length === 0) {
      setWarning(true);
      setTimeout(() => setWarning(false), 3000);
      return;
    }
    onClose();
    if (onOpenCustomerForm) {
      onOpenCustomerForm();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#003D27]/60 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-white border-l border-[#D4E2D9] shadow-2xl flex flex-col h-full max-h-dvh">
        {/* Header */}
        <div className="bg-[#003D27] px-5 py-4 flex items-center justify-between border-b-2 border-[#F28C28] shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="w-5 h-5 text-[#F28C28]" />
            <h3 className="font-heading font-bold text-white text-base tracking-wide uppercase">
              Seu Orçamento
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#D7EDE0] tabular-nums">
              {quoteItems.length} {quoteItems.length === 1 ? 'item' : 'itens'} ({totalUnits})
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Warning Alert */}
        {warning && (
          <div className="m-3 p-3 bg-[#FFF5EB] border border-[#F28C28] text-xs text-[#7A3E06] rounded-lg flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-[#F28C28] shrink-0" />
            <span>Adicione ao menos um produto para enviar o orçamento.</span>
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F7F5]">
          {quoteItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <PackageX className="w-12 h-12 text-[#8CA698] mb-3" />
              <p className="font-bold text-base text-[#003D27] mb-1">
                Nenhum produto selecionado
              </p>
              <p className="text-sm text-[#4A685A] max-w-xs mb-5">
                Clique nos produtos das tabelas para adicioná-los automaticamente ao seu orçamento.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#079447] hover:bg-[#20B65B] text-xs font-bold text-white uppercase rounded-xl transition-colors"
              >
                Voltar às tabelas
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between pb-2 border-b border-[#DCE5DF] text-xs font-bold text-[#355346]">
                <span>ITENS SELECIONADOS</span>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-[#D9534F] hover:underline flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar tudo</span>
                </button>
              </div>

              {quoteItems.map((item) => {
                const isWeight = isWeightBasedProduct(item.product);
                const isBasket = isBasketProduct(item.product);
                const itemSubtotalCents = calculateItemSubtotalCents(item);
                const dynamicApproxNote = formatDynamicApproxDescription(
                  item.product,
                  item.quantity
                );

                return (
                  <div
                    key={item.product.id}
                    className="p-3.5 bg-white rounded-xl border border-[#D4E2D9] space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-[#0F291E] break-words">
                          {item.product.name}
                        </h4>
                        <span className="text-xs text-[#4A685A] font-medium block tabular-nums">
                          {isWeight
                            ? `${formatSelectedQuantityDisplay(item)} · ${item.product.price}`
                            : `Medida: ${item.product.unit} · ${item.product.price}`}
                        </span>
                        {dynamicApproxNote && (
                          <span className="text-[11px] font-medium text-[#079447] block mt-0.5 tabular-nums">
                            {dynamicApproxNote}
                          </span>
                        )}
                        {isBasket && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#079447] mt-0.5">
                            <Truck className="w-3 h-3 shrink-0" />
                            <span>Frete grátis garantido</span>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.product.id)}
                        className="text-[#5C786B] hover:text-[#D9534F] p-1 transition-colors shrink-0"
                        title="Remover item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="inline-flex items-center rounded-lg border border-[#CBDAD1] bg-[#F5F7F5] p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          className="w-7 h-7 flex items-center justify-center text-[#003D27] disabled:opacity-30"
                          aria-label="Diminuir quantidade"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-bold text-xs text-[#003D27] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                          className="w-7 h-7 flex items-center justify-center text-[#003D27]"
                          aria-label="Aumentar quantidade"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right ml-auto">
                        <span className="text-xs sm:text-sm font-bold tabular-nums text-[#079447]">
                          {formatCurrencyCents(itemSubtotalCents)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer */}
        {quoteItems.length > 0 && (
          <div className="p-4 bg-white border-t border-[#DCE5DF] space-y-3 shrink-0">
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between text-[#4A685A] font-semibold">
                <span>Subtotal dos produtos:</span>
                <span className="tabular-nums text-[#003D27]">{formatCurrencyCents(subtotalCents)}</span>
              </div>
              <div className="flex items-center justify-between text-[#4A685A] font-semibold">
                <span>
                  Frete{basketIncluded ? ' (pedido com cesta)' : shippingCents === 0 ? ' (compras >= R$ 100)' : ''}:
                </span>
                <span
                  className={`tabular-nums font-bold ${
                    shippingCents === 0 ? 'text-[#079447]' : 'text-[#F28C28]'
                  }`}
                >
                  {shippingCents === 0 ? 'Grátis' : formatCurrencyCents(shippingCents)}
                </span>
              </div>
              {remainingFreeShippingCents > 0 && (
                <p className="text-[11px] text-[#7A3E06] bg-[#FFF7EE] px-2.5 py-1.5 rounded-lg border border-[#F28C28]/25">
                  Faltam <strong className="tabular-nums">{formatCurrencyCents(remainingFreeShippingCents)}</strong> ou 1 Cesta para frete grátis.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E6EDE8]">
              <span className="text-xs text-[#003D27] font-bold uppercase">
                Total do Pedido
              </span>
              <span className="text-2xl font-heading font-black text-[#079447] tabular-nums">
                {formatCurrencyCents(grandTotalCents)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="col-span-1 px-3 py-3 bg-[#F5F7F5] hover:bg-[#E4EFE8] border border-[#CBDAD1] rounded-xl text-xs font-bold uppercase text-[#003D27] flex items-center justify-center gap-1.5 transition-colors"
                title="Copiar texto"
              >
                {copied ? <Check className="w-4 h-4 text-[#079447]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copiado' : 'Copiar'}</span>
              </button>

              <button
                type="button"
                onClick={handleSend}
                className="col-span-1 sm:col-span-3 px-4 py-3 bg-[#079447] hover:bg-[#20B65B] text-white rounded-xl shadow-md text-xs font-heading font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
              >
                <Send className="w-4 h-4" />
                <span>Enviar Orçamento no WhatsApp</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
