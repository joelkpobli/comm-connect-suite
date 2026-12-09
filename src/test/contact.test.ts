import { describe, it, expect } from 'vitest';
import { WHATSAPP_NUMBER, WHATSAPP_DISPLAY, whatsappLink } from '@/lib/weechat/contact';

describe('Contact d’aide réel (WhatsApp)', () => {
  it('utilise le numéro fourni par le propriétaire', () => {
    expect(WHATSAPP_NUMBER).toBe('+2250504989523');
    expect(WHATSAPP_DISPLAY).toBe('+225 05 04 98 95 23');
  });

  it('construit un lien wa.me sans séparateur ni signe', () => {
    expect(whatsappLink('fr').startsWith('https://wa.me/2250504989523?text=')).toBe(true);
    expect(whatsappLink('en').startsWith('https://wa.me/2250504989523?text=')).toBe(true);
  });

  it('prépare un message dans la langue de l’interface', () => {
    const fr = decodeURIComponent(whatsappLink('fr').split('text=')[1]!);
    const en = decodeURIComponent(whatsappLink('en').split('text=')[1]!);
    expect(fr).toContain('Bonjour');
    expect(en).toContain('Hello');
    expect(fr).not.toBe(en);
  });
});

describe('former assistance number', () => {
  it('appears in no screen or email of the app', async () => {
    const files = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/test/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(50);
    expect(Object.entries(files).filter(([, text]) => /229\s?01\s?57\s?68\s?59\s?35/.test(text)).map(([path]) => path)).toEqual([]);
  });
});
