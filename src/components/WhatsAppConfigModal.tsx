import React, { useState } from 'react';
import { X, Check, Copy, ExternalLink, PhoneCall } from 'lucide-react';
import { WHATSAPP_NUMBER, DEFAULT_WHATSAPP_MESSAGE, getWhatsAppUrl } from '../config/whatsapp.ts';

interface WhatsAppConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WhatsAppConfigModal: React.FC<WhatsAppConfigModalProps> = ({ isOpen, onClose }) => {
  const [inputNumber, setInputNumber] = useState<string>(() => {
    return WHATSAPP_NUMBER || localStorage.getItem('naturi_whatsapp_number') || '';
  });
  const [copied, setCopied] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const sanitized = inputNumber.trim().replace(/\D/g, '');
  const previewUrl = sanitized ? getWhatsAppUrl(sanitized, DEFAULT_WHATSAPP_MESSAGE) : null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (sanitized) {
      localStorage.setItem('naturi_whatsapp_number', sanitized);
    } else {
      localStorage.removeItem('naturi_whatsapp_number');
    }
    window.dispatchEvent(new Event('whatsapp_config_updated'));
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  const handleClear = () => {
    setInputNumber('');
    localStorage.removeItem('naturi_whatsapp_number');
    window.dispatchEvent(new Event('whatsapp_config_updated'));
  };

  const copyConfigSnippet = () => {
    const snippet = `export const WHATSAPP_NUMBER: string = '${sanitized}';`;
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#003D27]/65 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white border border-[#D4E2D9] rounded-2xl shadow-2xl p-6 overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#003D27] via-[#F28C28] to-[#079447]" />

        <div className="flex items-center justify-between pb-4 border-b border-[#DCE5DF]">
          <div className="flex items-center gap-2.5">
            <PhoneCall className="w-5 h-5 text-[#079447]" />
            <h3 className="text-lg font-heading font-bold text-[#003D27]">Configuração do WhatsApp</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4A685A] hover:text-[#003D27] rounded-lg hover:bg-[#F5F7F5] transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="p-3.5 bg-[#F5F7F5] border border-[#D4E2D9] rounded-xl text-xs text-[#284739] space-y-1.5 leading-relaxed">
            <p className="font-bold text-[#003D27]">
              Formato obrigatório: <span className="text-[#079447] tabular-nums">55DDDNUMERO</span>
            </p>
            <p>
              Apenas números com DDI do Brasil (55), DDD de 2 dígitos e telefone com 8 ou 9 dígitos, sem espaços ou traços.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#003D27] mb-2">
              Número do Vendedor (DDI + DDD + Número)
            </label>
            <input
              type="text"
              placeholder="Ex: 5595999998888"
              value={inputNumber}
              onChange={(e) => setInputNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:ring-2 focus:ring-[#079447]/20 focus:bg-white text-[#0F291E] rounded-xl text-base sm:text-sm tracking-wider tabular-nums placeholder:text-[#6D877A] outline-none transition-colors"
            />
            {sanitized && (
              <p className="mt-1.5 text-xs text-[#079447] font-semibold tabular-nums">
                Número formatado: +{sanitized}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#4A685A] mb-1.5">
              Mensagem Pré-preenchida
            </label>
            <div className="p-3 bg-[#F5F7F5] border border-[#DCE5DF] rounded-xl text-xs text-[#284739] italic">
              &ldquo;{DEFAULT_WHATSAPP_MESSAGE}&rdquo;
            </div>
          </div>

          {previewUrl && (
            <div className="p-3 bg-[#F5F7F5] border border-[#DCE5DF] rounded-xl text-xs space-y-1">
              <span className="text-[#003D27] font-bold block">Link resultante gerado:</span>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#079447] hover:underline flex items-center gap-1 break-all"
              >
                <span>{previewUrl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          )}

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClear}
              className="px-3.5 py-2 text-xs font-semibold text-[#5C786B] hover:text-red-600 hover:bg-[#F5F7F5] rounded-lg transition-colors"
            >
              Limpar
            </button>

            <div className="flex items-center gap-2">
              {sanitized && (
                <button
                  type="button"
                  onClick={copyConfigSnippet}
                  className="px-3 py-2 text-xs font-bold text-[#003D27] bg-[#F5F7F5] hover:bg-[#E4EFE8] rounded-lg border border-[#CBDAD1] flex items-center gap-1.5 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#079447]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado!' : 'Copiar Código'}</span>
                </button>
              )}

              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-[#079447] hover:bg-[#20B65B] rounded-lg transition-colors shadow-sm flex items-center gap-1.5"
              >
                {savedSuccess ? <Check className="w-4 h-4" /> : null}
                <span>{savedSuccess ? 'Salvo!' : 'Salvar e Ativar'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
