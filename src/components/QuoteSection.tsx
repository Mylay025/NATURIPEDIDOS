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
  getSingleIncrementCents,
  hasBasketItem,
  isBasketProduct,
  isWeightBasedProduct,
} from '../utils/quote.ts';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Send,
  Copy,
  Check,
  AlertCircle,
  PackageX,
  ArrowRight,
  Truck,
} from 'lucide-react';

interface QuoteSectionProps {
  quoteItems: QuoteItem[];
  onUpdateQuantity: (productId: string, newQuantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearAll: () => void;
  onOpenCustomerForm?: () => void;
}

export const QuoteSection: React.FC<QuoteSectionProps> = ({
  quoteItems,
  onUpdateQuantity,
  onRemoveItem,
  onClearAll,
  onOpenCustomerForm,
}) => {
  const [copied, setCopied] = useState(false);
  const [showEmptyWarning, setShowEmptyWarning] = useState(false);

  const subtotalCents = calculateSubtotalCents(quoteItems);
  const shippingCents = calculateShippingCents(quoteItems);
  const grandTotalCents = calculateGrandTotalCents(quoteItems);
  const totalUnits = calculateTotalUnits(quoteItems);
  const basketIncluded = hasBasketItem(quoteItems);
  const remainingFreeShippingCents = getRemainingForFreeShippingCents(quoteItems);

  const handleSendWhatsApp = (e: React.MouseEvent) => {
    e.preventDefault();
    if (quoteItems.length === 0) {
      setShowEmptyWarning(true);
      setTimeout(() => setShowEmptyWarning(false), 3500);
      return;
    }
    if (onOpenCustomerForm) {
      onOpenCustomerForm();
    }
  };

  const handleCopyMessage = () => {
    if (quoteItems.length === 0) return;
    const msg = generateWhatsAppMessage(quoteItems);
    navigator.clipboard.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="orcamento" className="relative w-full overflow-x-clip py-14 sm:py-20 bg-white border-b border-[#DCE5DF] scroll-mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F28C28] mb-2">
            Resumo da Seleção
          </p>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-heading font-black text-[#003D27] tracking-tight text-balance">
            Seu <span className="text-[#079447]">Orçamento</span>
          </h2>

          <p className="mt-2.5 text-sm sm:text-base text-[#355346]">
            Revise os produtos escolhidos, ajuste as quantidades, confira o frete e envie seu pedido direto para o WhatsApp.
          </p>
        </div>

        {/* Warning if trying to submit empty */}
        {showEmptyWarning && (
          <div className="mb-6 p-4 bg-[#FFF5EB] border border-[#F28C28] rounded-xl flex items-center gap-3 text-[#7A3E06] text-sm font-medium">
            <AlertCircle className="w-5 h-5 text-[#F28C28] shrink-0" />
            <span>Por favor, selecione pelo menos um produto na tabela acima antes de enviar o orçamento.</span>
          </div>
        )}

        {/* Quote Container */}
        <div className="overflow-hidden rounded-2xl bg-white border border-[#D4E2D9] shadow-sm">
          <div className="bg-[#003D27] px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#F28C28]">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-5 h-5 text-[#F28C28]" />
              <span className="text-base sm:text-lg font-heading font-bold tracking-wide uppercase text-white">
                Produtos Selecionados
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-[#D7EDE0] tabular-nums">
                {quoteItems.length} {quoteItems.length === 1 ? 'produto' : 'produtos'} · {totalUnits}{' '}
                {totalUnits === 1 ? 'seleção' : 'seleções'}
              </span>
              {quoteItems.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-xs font-bold text-white/90 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-white/20"
                  title="Remover todos os itens da lista"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>Limpar lista</span>
                </button>
              )}
            </div>
          </div>

          {quoteItems.length === 0 ? (
            <div className="py-16 px-6 text-center flex flex-col items-center justify-center bg-[#F5F7F5]/60">
              <div className="w-16 h-16 rounded-full bg-white border border-[#D4E2D9] flex items-center justify-center text-[#079447] mb-4 shadow-xs">
                <PackageX className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-heading font-bold text-[#003D27] mb-2">
                Nenhum produto selecionado no momento
              </h3>
              <p className="text-sm text-[#4A685A] max-w-md mb-6">
                Navegue pelas tabelas de produtos acima e toque em qualquer item para adicioná-lo ao seu orçamento.
              </p>
              <a
                href="#produtos"
                className="px-6 py-3 bg-[#079447] hover:bg-[#20B65B] text-xs font-bold uppercase tracking-wider text-white rounded-xl transition-colors flex items-center gap-2 shadow-sm"
              >
                <span>Explorar Tabela de Produtos</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          ) : (
            <div>
              {/* Desktop Table View */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F5F7F5] text-[#284739] text-xs font-bold tracking-wider uppercase border-b border-[#DCE5DF]">
                      <th scope="col" className="py-3.5 px-5 text-left">Produto</th>
                      <th scope="col" className="py-3.5 px-3 text-center">Medida / Seleção</th>
                      <th scope="col" className="py-3.5 px-3 text-right">Preço Ref.</th>
                      <th scope="col" className="py-3.5 px-4 text-center">Quantidade</th>
                      <th scope="col" className="py-3.5 px-4 text-right">Subtotal</th>
                      <th scope="col" className="py-3.5 px-4 text-center">Remover</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quoteItems.map((item, index) => {
                      const isAlternate = index % 2 === 1;
                      const isWeight = isWeightBasedProduct(item.product);
                      const isBasket = isBasketProduct(item.product);
                      const itemSubtotalCents = calculateItemSubtotalCents(item);
                      const incrementCents = getSingleIncrementCents(item.product);
                      const dynamicApproxNote = formatDynamicApproxDescription(
                        item.product,
                        item.quantity
                      );

                      return (
                        <tr
                          key={item.product.id}
                          className={`border-b border-[#E6EDE8] transition-colors ${
                            isAlternate ? 'bg-[#F5F7F5]/65' : 'bg-white'
                          }`}
                        >
                          <td className="py-4 px-5 font-semibold text-sm sm:text-[15px] text-[#0F291E]">
                            <div>{item.product.name}</div>
                            {isWeight && (
                              <span className="text-xs font-medium text-[#4A685A] block mt-0.5 tabular-nums">
                                {formatSelectedQuantityDisplay(item)}
                              </span>
                            )}
                            {dynamicApproxNote && (
                              <span className="text-[11px] font-medium text-[#079447] block mt-0.5 tabular-nums">
                                {dynamicApproxNote}
                              </span>
                            )}
                            {isBasket && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#079447] mt-0.5">
                                <Truck className="w-3.5 h-3.5 shrink-0" />
                                <span>Garante frete grátis no pedido</span>
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-3 text-center text-xs sm:text-sm text-[#355346] font-semibold tabular-nums">
                            {item.product.unit}
                          </td>

                          <td className="py-4 px-3 text-right text-xs sm:text-sm text-[#355346] font-medium tabular-nums">
                            {isWeight ? (
                              <div>
                                <span className="block">{item.product.price}</span>
                                <span className="text-[11px] text-[#5C786B]">
                                  ({formatCurrencyCents(incrementCents)} / {item.product.unit})
                                </span>
                              </div>
                            ) : (
                              item.product.price
                            )}
                          </td>

                          <td className="py-4 px-4 text-center">
                            <div className="inline-flex items-center rounded-xl border border-[#CBDAD1] bg-[#F5F7F5] p-1">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#003D27] hover:bg-white disabled:opacity-30 transition-colors"
                                title="Diminuir quantidade"
                                aria-label="Diminuir quantidade"
                              >
                                <Minus className="w-4 h-4" />
                              </button>

                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10);
                                  if (!isNaN(val) && val >= 1) {
                                    onUpdateQuantity(item.product.id, val);
                                  }
                                }}
                                className="w-11 text-center font-bold text-sm bg-transparent text-[#003D27] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#079447]/30 rounded"
                                aria-label="Quantidade"
                              />

                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#003D27] hover:bg-white transition-colors"
                                title="Aumentar quantidade"
                                aria-label="Aumentar quantidade"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </td>

                          <td className="py-4 px-4 text-right font-bold text-sm sm:text-[15px] tabular-nums text-[#079447]">
                            {formatCurrencyCents(itemSubtotalCents)}
                          </td>

                          <td className="py-4 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.product.id)}
                              className="p-2 text-[#5C786B] hover:text-[#D9534F] hover:bg-[#F5F7F5] rounded-lg transition-colors"
                              title="Remover produto da lista"
                              aria-label={`Remover ${item.product.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards View */}
              <div className="sm:hidden divide-y divide-[#E6EDE8]">
                {quoteItems.map((item) => {
                  const isWeight = isWeightBasedProduct(item.product);
                  const isBasket = isBasketProduct(item.product);
                  const itemSubtotalCents = calculateItemSubtotalCents(item);
                  const dynamicApproxNote = formatDynamicApproxDescription(
                    item.product,
                    item.quantity
                  );

                  return (
                    <div key={item.product.id} className="p-4 space-y-3 bg-white">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-base text-[#0F291E] break-words">
                            {item.product.name}
                          </h4>
                          <span className="text-xs text-[#4A685A] font-medium block mt-0.5 tabular-nums">
                            {isWeight
                              ? `${formatSelectedQuantityDisplay(item)} · ${item.product.price}`
                              : `Medida: ${item.product.unit} · Unit: ${item.product.price}`}
                          </span>
                          {dynamicApproxNote && (
                            <span className="text-[11px] font-medium text-[#079447] block mt-0.5 tabular-nums">
                              {dynamicApproxNote}
                            </span>
                          )}
                          {isBasket && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#079447] mt-1">
                              <Truck className="w-3.5 h-3.5 shrink-0" />
                              <span>Garante frete grátis</span>
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product.id)}
                          className="p-2 text-[#5C786B] hover:text-[#D9534F] shrink-0"
                          aria-label={`Remover ${item.product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="inline-flex items-center rounded-xl border border-[#CBDAD1] bg-[#F5F7F5] p-1">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            className="w-9 h-9 flex items-center justify-center text-[#003D27] disabled:opacity-30"
                            aria-label="Diminuir quantidade"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-9 text-center font-bold text-sm text-[#003D27] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                            className="w-9 h-9 flex items-center justify-center text-[#003D27]"
                            aria-label="Aumentar quantidade"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="text-xs text-[#4A685A] block">Subtotal</span>
                          <span className="font-bold text-sm tabular-nums text-[#079447]">
                            {formatCurrencyCents(itemSubtotalCents)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Shipping Info Strip */}
              <div className="px-5 py-3 bg-[#FFF7EE] border-t border-[#DCE5DF] flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <div className="flex items-center gap-2 text-[#003D27]">
                  <Truck className="w-4 h-4 text-[#F28C28] shrink-0" />
                  {basketIncluded ? (
                    <span className="text-[#079447]">
                      Frete Grátis aplicado automaticamente por conter cesta no pedido!
                    </span>
                  ) : shippingCents === 0 ? (
                    <span className="text-[#079447]">
                      Parabéns! Você atingiu R$ 100,00 e ganhou Frete Grátis.
                    </span>
                  ) : (
                    <span>
                      Faltam <strong className="text-[#F28C28] tabular-nums">{formatCurrencyCents(remainingFreeShippingCents)}</strong> em produtos (ou adicione uma Cesta) para ganhar <strong>Frete Grátis</strong>.
                    </span>
                  )}
                </div>
              </div>

              {/* Summary & WhatsApp Action Footer */}
              <div className="p-5 sm:p-6 bg-[#F5F7F5] border-t border-[#DCE5DF] flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="w-full md:w-auto grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                  <div>
                    <span className="text-xs text-[#4A685A] uppercase font-bold tracking-wider block">
                      Subtotal dos Produtos
                    </span>
                    <span className="text-lg font-bold text-[#003D27] tabular-nums">
                      {formatCurrencyCents(subtotalCents)}
                    </span>
                  </div>

                  <div className="border-t sm:border-t-0 sm:border-l border-[#CBDAD1] pt-3 sm:pt-0 sm:pl-6">
                    <span className="text-xs text-[#4A685A] uppercase font-bold tracking-wider block">
                      Frete
                    </span>
                    <span
                      className={`text-lg font-bold tabular-nums ${
                        shippingCents === 0 ? 'text-[#079447]' : 'text-[#F28C28]'
                      }`}
                    >
                      {shippingCents === 0 ? 'Grátis' : formatCurrencyCents(shippingCents)}
                    </span>
                  </div>

                  <div className="border-t sm:border-t-0 sm:border-l border-[#CBDAD1] pt-3 sm:pt-0 sm:pl-6">
                    <span className="text-xs text-[#4A685A] uppercase font-bold tracking-wider block">
                      Total do Pedido
                    </span>
                    <span className="text-2xl sm:text-3xl font-heading font-black text-[#079447] tabular-nums">
                      {formatCurrencyCents(grandTotalCents)}
                    </span>
                  </div>
                </div>

                <div className="w-full md:w-auto flex flex-col sm:flex-row items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="w-full sm:w-auto px-4 py-3.5 bg-white hover:bg-[#EBF4EE] text-[#003D27] rounded-xl border border-[#CBDAD1] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors sm:whitespace-nowrap"
                    title="Copiar texto do orçamento"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-[#079447]" />
                    ) : (
                      <Copy className="w-4 h-4 text-[#4A685A]" />
                    )}
                    <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSendWhatsApp}
                    className="w-full sm:w-auto px-5 sm:px-6 py-3.5 bg-[#079447] hover:bg-[#20B65B] text-white rounded-xl shadow-md text-xs sm:text-sm font-heading font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98] text-center leading-tight sm:whitespace-nowrap"
                  >
                    <Send className="w-4 h-4 text-white shrink-0" />
                    <span>Enviar Orçamento no WhatsApp</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
