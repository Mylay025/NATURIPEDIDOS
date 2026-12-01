/**
 * Configuração de contato via WhatsApp para a NATURI
 *
 * INSTRUÇÃO:
 * Para definir o número do vendedor, insira o telefone no formato internacional:
 * 55 + DDD + Número (apenas dígitos, sem espaços, traços ou parênteses).
 * Exemplo: '5511999998888'
 */
export const WHATSAPP_NUMBER: string = '558695486610';

export const DEFAULT_WHATSAPP_MESSAGE: string =
  'Olá! Acessei o catálogo da NATURI e gostaria de obter informações sobre produtos e pedidos.';

/**
 * Função utilitária para gerar o link do WhatsApp
 */
export function getWhatsAppUrl(customNumber?: string, customMessage?: string): string | null {
  const phone = (customNumber || WHATSAPP_NUMBER).trim().replace(/\D/g, '');
  if (!phone) {
    return null;
  }
  const message = encodeURIComponent(customMessage || DEFAULT_WHATSAPP_MESSAGE);
  return `https://wa.me/${phone}?text=${message}`;
}
