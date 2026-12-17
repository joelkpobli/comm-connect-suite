import { describe, expect, it } from 'vitest';
import { feedbackSchema, feedbackWhatsapp, starValue } from '@/lib/weechat/feedback';

describe('Avis des membres', () => {
  it('accepte une note de 1 à 5 étoiles', () => {
    for (const rating of [1, 5]) expect(feedbackSchema.safeParse({ kind: 'rating', topic: 'swap-live', rating, locale: 'fr' }).success).toBe(true);
  });
  it('refuse une note hors de 1 à 5', () => {
    for (const rating of [0, 6, 4.5]) expect(feedbackSchema.safeParse({ kind: 'rating', topic: 'swap-live', rating, locale: 'fr' }).success).toBe(false);
    expect(starValue('7')).toBeNull();
    expect(starValue('4')).toBe(4);
  });
  it('refuse une note sans étoiles et un sujet inconnu', () => {
    expect(feedbackSchema.safeParse({ kind: 'rating', topic: 'swap-live', locale: 'fr' }).success).toBe(false);
    expect(feedbackSchema.safeParse({ kind: 'rating', topic: 'autre-chose', rating: 5, locale: 'fr' }).success).toBe(false);
  });
  it('limite le commentaire libre à 1 000 caractères', () => {
    expect(feedbackSchema.safeParse({ kind: 'idea', topic: 'avatars', locale: 'en', comment: 'x'.repeat(1001) }).success).toBe(false);
  });
  it('prépare le même avis pour WhatsApp, dans la langue du membre', () => {
    const url = feedbackWhatsapp({ kind: 'rating', topic: 'swap-live', rating: 4, locale: 'en', comment: 'Great' });
    expect(url.startsWith('https://wa.me/2250504989523?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1] ?? '')).toBe('Hello Weechat, my rating for Swap Live: 4/5.\nGreat');
  });
});
