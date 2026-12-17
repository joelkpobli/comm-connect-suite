import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '@/lib/email-templates/registry';

const NAMES = ['welcome', 'purchase-thanks', 'first-steps', 'feedback-stars', 'feature-wishes'] as const;
const html = (name: string, data: Record<string, unknown>) => {
  const entry = TEMPLATES[name];
  if (!entry) throw new Error(`missing template ${name}`);
  return renderToStaticMarkup(React.createElement(entry.component, data)).replace(/<!--.*?-->/g, '');
};
const subject = (name: string, data: Record<string, unknown>) => {
  const s = TEMPLATES[name]?.subject;
  return typeof s === 'function' ? s(data) : s;
};

describe('E-mails aux membres', () => {
  it.each(NAMES)('%s ne parle ni de prix, ni de points, ni de test gratuit', (name) => {
    for (const locale of ['fr', 'en']) {
      expect(html(name, { locale, name: 'Awa', packLabel: 'Pack Starter', topic: 'swap-live' })).not.toMatch(/FCFA|points?\b|€|\$|gratuit|free trial|per second|par seconde/i);
    }
  });
  it.each(NAMES)('%s s’adapte à la langue du membre', (name) => {
    expect(html(name, { locale: 'en', name: 'Awa' })).toContain('Hello Awa,');
    expect(html(name, { locale: 'fr', name: 'Awa' })).toContain('Bonjour Awa,');
    expect(subject(name, { locale: 'en' })).not.toBe(subject(name, { locale: 'fr' }));
  });
  it('propose cinq étoiles, chacune ouvrant la page d’avis avec sa note', () => {
    const page = html('feedback-stars', { locale: 'en', topic: 'swap-live' });
    for (const n of [1, 2, 3, 4, 5]) expect(page).toContain(`https://www.weechat.online/avis?sujet=swap-live&amp;note=${n}&amp;lang=en`);
  });
  it('propose chaque idée en un clic, plus WhatsApp', () => {
    const page = html('feature-wishes', { locale: 'fr' });
    for (const idea of ['avatars', 'decors', 'voix', 'directs', 'autre']) expect(page).toContain(`https://www.weechat.online/avis?idee=${idea}&amp;lang=fr`);
    expect(page).toContain('https://wa.me/2250504989523');
  });
  it('envoie tous les liens d’aide vers le numéro WhatsApp de Weechat', () => {
    for (const name of [...NAMES, 'swap-live', 'live-streaming']) {
      const links = html(name, { locale: 'fr' }).match(/https:\/\/wa\.me\/[^"?]*/g) ?? [];
      expect(links.length).toBeGreaterThan(0);
      expect(new Set(links)).toEqual(new Set(['https://wa.me/2250504989523']));
    }
  });
});
