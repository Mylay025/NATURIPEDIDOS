import React, { useState } from 'react';
import { QuoteItem, CustomerFormData, INITIAL_CUSTOMER_FORM } from '../types/quote.ts';
import {
  calculateGrandTotalCents,
  calculateItemSubtotalCents,
  calculateShippingCents,
  calculateSubtotalCents,
  calculateTotalUnits,
  formatCurrencyCents,
  formatSelectedQuantityDisplay,
  generateWhatsAppMessage,
  getWhatsAppQuoteUrl,
  hasBasketItem,
  isWeightBasedProduct,
} from '../utils/quote.ts';
import {
  X,
  Send,
  User,
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  ArrowLeft,
  ShoppingCart,
  AlertTriangle,
  MessageSquareText,
} from 'lucide-react';

interface CustomerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  quoteItems: QuoteItem[];
  onQuoteFinalized?: () => void;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  isOpen,
  onClose,
  quoteItems,
  onQuoteFinalized,
}) => {
  const [formData, setFormData] = useState<CustomerFormData>(() => {
    try {
      const saved = localStorage.getItem('naturi_customer_data');
      if (!saved) return INITIAL_CUSTOMER_FORM;
      const parsed = JSON.parse(saved);
      return {
        fullName: typeof parsed.fullName === 'string' ? parsed.fullName : '',
        address: typeof parsed.address === 'string' ? parsed.address : '',
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      };
    } catch {
      return INITIAL_CUSTOMER_FORM;
    }
  });

  const [errors, setErrors] = useState<Partial<Record<keyof CustomerFormData, string>>>({});
  const [copied, setCopied] = useState(false);
  const [isReadyToSend, setIsReadyToSend] = useState(false);
  const [showSendConfirmModal, setShowSendConfirmModal] = useState(false);
  const [awaitingFinalConfirmation, setAwaitingFinalConfirmation] = useState(false);

  if (!isOpen) return null;

  const subtotalCents = calculateSubtotalCents(quoteItems);
  const shippingCents = calculateShippingCents(quoteItems);
  const grandTotalCents = calculateGrandTotalCents(quoteItems);
  const totalUnits = calculateTotalUnits(quoteItems);
  const basketIncluded = hasBasketItem(quoteItems);

  const handleChange = (field: keyof CustomerFormData, value: string) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);

    try {
      localStorage.setItem('naturi_customer_data', JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof CustomerFormData, string>> = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Informe seu nome';
    }
    if (!formData.address.trim()) {
      newErrors.address = 'Informe seu endereço para entrega';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleConfirmForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      setIsReadyToSend(true);
    }
  };

  const handleCopyMessage = () => {
    const msg = generateWhatsAppMessage(quoteItems, formData);
    navigator.clipboard.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCloseModal = () => {
    setShowSendConfirmModal(false);
    setAwaitingFinalConfirmation(false);
    onClose();
  };

  const handleProceedToWhatsApp = () => {
    setShowSendConfirmModal(false);
    setAwaitingFinalConfirmation(true);
  };

  const handleConfirmFinalized = () => {
    setShowSendConfirmModal(false);
    setAwaitingFinalConfirmation(false);
    setIsReadyToSend(false);
    setCopied(false);
    setErrors({});
    setFormData((prev) => {
      const resetNotes = { ...prev, notes: '' };
      try {
        localStorage.setItem('naturi_customer_data', JSON.stringify(resetNotes));
      } catch {
        // ignore
      }
      return resetNotes;
    });
    if (onQuoteFinalized) {
      onQuoteFinalized();
    } else {
      onClose();
    }
  };

  const whatsAppUrl = getWhatsAppQuoteUrl(quoteItems, formData);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#003D27]/65 backdrop-blur-xs">
      <div className="relative w-full max-w-xl bg-white border border-[#D4E2D9] rounded-2xl shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden">
        {/* Accent Top Stripe */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#003D27] via-[#F28C28] to-[#079447] shrink-0" />

        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#DCE5DF] flex items-center justify-between gap-3 shrink-0 bg-[#003D27] text-white">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-heading font-bold uppercase tracking-wide">
              {awaitingFinalConfirmation
                ? 'Confirmar Finalização'
                : isReadyToSend
                ? 'Orçamento Pronto para Envio'
                : 'Dados para Envio do Pedido'}
            </h3>
            <p className="text-xs text-[#D7EDE0] mt-0.5">
              {awaitingFinalConfirmation
                ? 'Após retornar do WhatsApp, confirme abaixo se o orçamento foi finalizado'
                : isReadyToSend
                ? 'Confira seus dados e encaminhe o pedido pelo WhatsApp'
                : 'Informe apenas seu nome e endereço para finalizar o envio'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Order Preview Strip */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F5F7F5] border-b border-[#DCE5DF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#284739] font-semibold shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[#F28C28]" />
            <span className="tabular-nums">
              {quoteItems.length} {quoteItems.length === 1 ? 'item' : 'itens'} ({totalUnits})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span>Total com frete:</span>
            <span className="text-[#079447] font-bold text-sm tabular-nums">
              {formatCurrencyCents(grandTotalCents)}
            </span>
            <span className={shippingCents === 0 ? 'text-[#079447]' : 'text-[#F28C28]'}>
              ({shippingCents === 0 ? 'Frete grátis' : `Frete ${formatCurrencyCents(shippingCents)}`})
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-white">
          {!isReadyToSend ? (
            <form id="customer-form" onSubmit={handleConfirmForm} className="space-y-4">
              <div className="p-3.5 bg-[#F5F7F5] border border-[#D4E2D9] rounded-xl text-xs sm:text-sm text-[#284739]">
                Preencha seu nome e endereço completo abaixo para enviar seu pedido pelo WhatsApp.
              </div>

              <div>
                <label className="text-xs font-bold text-[#003D27] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#079447]" />
                  <span>Nome *</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria Oliveira"
                  value={formData.fullName}
                  onChange={(e) => handleChange('fullName', e.target.value)}
                  className={`w-full px-3.5 py-3 bg-[#F5F7F5] border rounded-xl text-base text-[#0F291E] placeholder:text-[#6D877A] focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                    errors.fullName
                      ? 'border-red-500 focus:ring-red-500/20'
                      : 'border-[#CBDAD1] focus:border-[#079447] focus:ring-[#079447]/20'
                  }`}
                />
                {errors.fullName && (
                  <span className="text-xs text-red-600 mt-1 block">{errors.fullName}</span>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-[#003D27] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#079447]" />
                  <span>Endereço *</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Rua, número, bairro e ponto de referência..."
                  value={formData.address}
                  onChange={(e) => handleChange('address', e.target.value)}
                  className={`w-full px-3.5 py-2.5 bg-[#F5F7F5] border rounded-xl text-base text-[#0F291E] placeholder:text-[#6D877A] focus:bg-white focus:outline-none focus:ring-2 transition-colors resize-none ${
                    errors.address
                      ? 'border-red-500 focus:ring-red-500/20'
                      : 'border-[#CBDAD1] focus:border-[#079447] focus:ring-[#079447]/20'
                  }`}
                />
                {errors.address && (
                  <span className="text-xs text-red-600 mt-1 block">{errors.address}</span>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-[#003D27] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <MessageSquareText className="w-4 h-4 text-[#079447]" />
                  <span>Observações (opcional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Manga mais verde ou mais madura, kiwi mais verde ou mais maduro, ou banana mais madura..."
                  value={formData.notes || ''}
                  onChange={(e) => handleChange('notes', e.target.value)}
                  className="w-full px-3.5 py-3 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:ring-2 focus:ring-[#079447]/20 rounded-xl text-base text-[#0F291E] placeholder:text-[#6D877A] focus:bg-white focus:outline-none transition-colors resize-none"
                />
                <p className="text-[11px] text-[#4A685A] mt-1 leading-snug">
                  Exemplo: manga mais verde ou mais madura, kiwi mais verde ou mais maduro, ou banana mais madura.
                </p>
              </div>
            </form>
          ) : awaitingFinalConfirmation ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#E6F7ED] border border-[#079447]/40 rounded-xl flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#079447] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-[#0F291E] space-y-1">
                  <p className="font-bold text-[#003D27]">
                    Você já concluiu o envio pelo WhatsApp?
                  </p>
                  <p className="text-[#284739]">
                    Se o orçamento já foi enviado e finalizado, confirme abaixo para limpar a lista atual e iniciar um novo pedido. Caso contrário, seus produtos continuam salvos.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-[#F5F7F5] rounded-xl border border-[#D4E2D9] text-xs space-y-2 text-[#284739]">
                <div className="font-bold uppercase flex items-center justify-between text-[#003D27]">
                  <span>Lista Atual Mantida</span>
                  <span className="text-[#079447] text-sm tabular-nums">
                    {formatCurrencyCents(grandTotalCents)}
                  </span>
                </div>
                <p className="text-[#4A685A] tabular-nums">
                  {quoteItems.length} {quoteItems.length === 1 ? 'produto' : 'produtos'} ({totalUnits}{' '}
                  {totalUnits === 1 ? 'seleção' : 'seleções'}) para {formData.fullName}.
                </p>
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#079447] hover:text-[#003D27] underline underline-offset-2 pt-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Abrir WhatsApp novamente</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-[#E6F7ED] border border-[#079447]/40 rounded-xl flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#079447] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-[#0F291E]">
                  <p className="font-bold text-[#003D27]">Dados confirmados com sucesso!</p>
                  <p className="text-[#284739] mt-0.5">
                    Clique em &ldquo;Encaminhar no WhatsApp&rdquo; para enviar sua lista completa ao vendedor.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-[#F5F7F5] rounded-xl border border-[#D4E2D9] text-xs space-y-3 text-[#284739]">
                <div className="font-bold border-b border-[#DCE5DF] pb-2 uppercase flex flex-wrap items-center justify-between gap-2 text-[#003D27]">
                  <span>Prévia do Pedido</span>
                  <span className="text-[#079447] font-bold text-sm tabular-nums">
                    {formatCurrencyCents(grandTotalCents)}
                  </span>
                </div>

                <div className="space-y-1.5 border-b border-[#DCE5DF] pb-3 break-words">
                  <div>
                    <strong className="text-[#003D27]">Nome:</strong> {formData.fullName}
                  </div>
                  <div>
                    <strong className="text-[#003D27]">Endereço:</strong> {formData.address}
                  </div>
                  {formData.notes?.trim() && (
                    <div>
                      <strong className="text-[#003D27]">Observações:</strong> {formData.notes.trim()}
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-b border-[#DCE5DF] pb-3">
                  <div className="text-[#003D27] font-bold uppercase">Itens do Pedido:</div>
                  {quoteItems.map((item, index) => {
                    const isWeight = isWeightBasedProduct(item.product);
                    const itemSubtotalCents = calculateItemSubtotalCents(item);

                    return (
                      <div
                        key={item.product.id}
                        className="p-2.5 bg-white rounded-lg border border-[#E2EBE5] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[#0F291E] font-bold break-words">
                            {index + 1}. {item.product.name}
                          </div>
                          <div className="text-[#4A685A] tabular-nums break-words">
                            {isWeight
                              ? `${formatSelectedQuantityDisplay(item)} · ${item.product.price}`
                              : `${item.quantity}x ${item.product.price} (${item.product.unit})`}
                          </div>
                        </div>
                        <div className="font-bold tabular-nums text-right shrink-0 text-[#079447]">
                          {formatCurrencyCents(itemSubtotalCents)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#355346] font-semibold">
                    <span>Subtotal dos produtos:</span>
                    <span className="tabular-nums">{formatCurrencyCents(subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-[#355346] font-semibold">
                    <span>
                      Frete{basketIncluded ? ' (pedido com cesta)' : ''}:
                    </span>
                    <span
                      className={`tabular-nums font-bold ${
                        shippingCents === 0 ? 'text-[#079447]' : 'text-[#F28C28]'
                      }`}
                    >
                      {shippingCents === 0 ? 'Grátis' : formatCurrencyCents(shippingCents)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-sm text-[#003D27] pt-1 border-t border-[#DCE5DF]">
                    <span>TOTAL DO PEDIDO:</span>
                    <span className="text-[#079447] tabular-nums">
                      {formatCurrencyCents(grandTotalCents)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsReadyToSend(false)}
                className="text-xs font-bold text-[#003D27] hover:text-[#079447] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Editar dados preenchidos</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 bg-[#F5F7F5] border-t border-[#DCE5DF] flex flex-col-reverse sm:flex-row items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={awaitingFinalConfirmation ? () => setAwaitingFinalConfirmation(false) : handleCloseModal}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-[#4A685A] hover:text-[#003D27] hover:bg-white rounded-xl transition-colors"
          >
            {awaitingFinalConfirmation ? 'Voltar e manter lista' : 'Cancelar'}
          </button>

          <div className="w-full sm:w-auto flex items-center gap-2">
            {!isReadyToSend ? (
              <button
                type="submit"
                form="customer-form"
                className="w-full sm:w-auto px-6 py-3 bg-[#079447] hover:bg-[#20B65B] text-white rounded-xl shadow-md text-xs font-heading font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
              >
                <span>Validar e Continuar</span>
              </button>
            ) : awaitingFinalConfirmation ? (
              <button
                type="button"
                onClick={handleConfirmFinalized}
                className="w-full sm:w-auto px-5 sm:px-6 py-3 bg-[#079447] hover:bg-[#20B65B] text-white rounded-xl shadow-md text-xs font-heading font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98] text-center"
              >
                <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                <span>Confirmar que foi finalizado</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="px-4 py-3 bg-white hover:bg-[#E4EFE8] border border-[#CBDAD1] rounded-xl text-xs font-bold uppercase text-[#003D27] flex items-center justify-center gap-1.5 transition-colors shrink-0"
                  title="Copiar texto completo"
                >
                  {copied ? <Check className="w-4 h-4 text-[#079447]" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSendConfirmModal(true)}
                  className="flex-1 sm:flex-none px-5 sm:px-6 py-3 bg-[#079447] hover:bg-[#20B65B] text-white rounded-xl shadow-md text-xs font-heading font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98] text-center"
                >
                  <Send className="w-4 h-4 text-white shrink-0" />
                  <span>Encaminhar no WhatsApp</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Pre-WhatsApp Confirmation Window */}
      {showSendConfirmModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#003D27]/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whatsapp-confirm-title"
        >
          <div className="w-full max-w-md bg-white border border-[#D4E2D9] rounded-2xl shadow-2xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#003D27] via-[#F28C28] to-[#079447]" />
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF5EB] border border-[#F28C28]/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#F28C28]" />
                </div>
                <div className="min-w-0">
                  <h4
                    id="whatsapp-confirm-title"
                    className="text-base font-heading font-bold text-[#003D27]"
                  >
                    Aviso antes do envio
                  </h4>
                  <p className="mt-1.5 text-sm text-[#284739] leading-relaxed">
                    Após enviar no WhatsApp, a lista no site ira apagar, para você iniciar outra 🛒
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowSendConfirmModal(false)}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#F5F7F5] hover:bg-[#E4EFE8] text-[#003D27] border border-[#CBDAD1] rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Voltar
                </button>
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleProceedToWhatsApp}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#079447] hover:bg-[#20B65B] text-white rounded-xl shadow-md text-xs font-heading font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors active:scale-[0.98] text-center"
                >
                  <Send className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>Sim, continuar</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
