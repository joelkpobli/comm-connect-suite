import { describe, expect, it } from 'vitest';
import { ownsProfilePhoto, profilePhotoLimit, profileSymbol, validProfilePhoto } from '@/lib/weechat/profile-avatar';
import { profileSchema } from '@/lib/weechat/profile-schema';
describe('Private account profile photos', () => {
  it('accepts images up to 2 MB and rejects other formats and empty files', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) expect(validProfilePhoto({ type, size: profilePhotoLimit })).toBe(true);
    expect(validProfilePhoto({ type: 'image/png', size: profilePhotoLimit + 1 })).toBe(false);
    expect(validProfilePhoto({ type: 'image/svg+xml', size: 100 })).toBe(false);
    expect(validProfilePhoto({ type: 'image/png', size: 0 })).toBe(false);
  });
  it('only accepts the owner folder without traversal or external URLs', () => {
    expect(ownsProfilePhoto('owner/photo.webp', 'owner')).toBe(true);
    for (const path of ['other/photo.webp', 'owner/../other/photo.webp', 'https://example.org/photo.webp', 'owner-x/photo.webp']) expect(ownsProfilePhoto(path, 'owner')).toBe(false);
  });
  it('validates saved avatar choices and keeps old profile clients compatible', () => {
    const input = { display_name: 'Marc Dupont', ui_locale: 'fr', voice_language: 'en' };
    expect(profileSchema.safeParse(input).success).toBe(true);
    for (const avatar_choice of ['initials', 'orbit', 'spark', 'leaf', 'wave', 'photo']) expect(profileSchema.safeParse({ ...input, avatar_choice }).success).toBe(true);
    expect(profileSchema.safeParse({ ...input, avatar_choice: 'unknown' }).success).toBe(false);
  });
  it('preserves the initials fallback and selected account symbol', () => {
    expect(profileSymbol('Marc Dupont', 'initials')).toBe('MD');
    expect(profileSymbol('Marc Dupont', 'spark')).toBe('✦');
    expect(profileSymbol('', 'photo')).toBe('W');
  });
});