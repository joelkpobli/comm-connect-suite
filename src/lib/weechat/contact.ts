// Coordonnées d'aide réelles de Weechat (fournies par le propriétaire du projet).
// Le numéro est unique et sert de point de contact WhatsApp sur tous les écrans.
export const WHATSAPP_NUMBER = '+2250504989523';
export const WHATSAPP_DISPLAY = '+225 05 04 98 95 23';

const PREFILL: Record<'fr' | 'en', string> = {
  fr: "Bonjour Weechat, j'ai besoin d'aide.",
  en: 'Hello Weechat, I need help.',
};

export function whatsappLink(locale: 'fr' | 'en' = 'fr'): string {
  const digits = WHATSAPP_NUMBER.replace(/\D/g, '');
  const message = PREFILL[locale] ?? PREFILL.fr;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// Chaînes officielles où sont publiées les démonstrations vidéo (liens fournis par le propriétaire).
export const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbEmcYL29757RyrI4V0o';
export const TELEGRAM_CHANNEL_URL = 'https://t.me/weechat3';
