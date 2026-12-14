import { describe, expect, it } from 'vitest';
import { APPEARANCE_PRICE_TOKENS, BG_CATEGORIES, libraryAvatars, libraryBackgrounds, parsePrefs, placeAvatar } from '@/lib/weechat/appearance-library';
import { backgrounds } from '@/lib/weechat/persona-catalog';

describe('appearance library', () => {
  it('offers 20 to 30 real portraits of women and men, with no cut-out figure left', () => {
    expect(libraryAvatars.length).toBeGreaterThanOrEqual(20); expect(libraryAvatars.length).toBeLessThanOrEqual(30);
    expect(libraryAvatars.filter(a => a.g === 'f').length).toBeGreaterThanOrEqual(8);
    expect(libraryAvatars.filter(a => a.g === 'm').length).toBeGreaterThanOrEqual(8);
    expect(libraryAvatars.some(a => ['f1', 'f2', 'm1'].includes(a.id) || a.pose === 'stand')).toBe(false);
    expect(libraryAvatars.every(a => a.credit.includes('Pexels') && a.src.includes('/portrait-'))).toBe(true);
  });
  it('keeps every existing background', () => {
    for (const b of backgrounds) expect(libraryBackgrounds.some(x => x.id === b.id)).toBe(true);
  });
  it('every category has backgrounds and every item has a licence credit', () => {
    for (const c of BG_CATEGORIES) expect(libraryBackgrounds.filter(b => b.cat === c).length).toBeGreaterThan(2);
    expect([...libraryAvatars, ...libraryBackgrounds].every(x => /Pexels|Wikimedia/.test(x.credit))).toBe(true);
  });
  it('has no duplicate ids', () => {
    const ids = [...libraryAvatars, ...libraryBackgrounds].map(x => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('is free', () => { expect(APPEARANCE_PRICE_TOKENS).toBe(0); });
  it('restores saved prefs and clamps bad values', () => {
    const p = parsePrefs(JSON.stringify({ avatarId: 'p36713031', backgroundId: 'office-4', scale: 9, x: 0.2 }));
    expect(p).toMatchObject({ avatarId: 'p36713031', backgroundId: 'office-4', scale: 1.6, x: 0.2 });
    expect(parsePrefs('not json').scale).toBe(1);
  });
  it('size and position move the figure', () => {
    const a = placeAvatar(1280, 720, 300, 900, 'stand', { scale: 1, x: 0, y: 0 });
    const b = placeAvatar(1280, 720, 300, 900, 'stand', { scale: 1.2, x: 0.1, y: 0 });
    expect(b.h).toBeCloseTo(a.h * 1.2); expect(b.x + b.w / 2).toBeCloseTo(a.x + a.w / 2 + 128);
  });
});
