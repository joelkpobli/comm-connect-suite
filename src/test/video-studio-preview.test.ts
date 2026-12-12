import { describe, expect, it } from 'vitest';
import { previewClipDuration, proposedVideoPacks } from '@/lib/weechat/video-studio-preview';

describe('Video studio presentation rules', () => {
  it('preserves the approved pack prices and total tokens', () => {
    expect(proposedVideoPacks.map(p => [p.xof, p.base + p.bonus])).toEqual([[1900, 80], [4900, 350], [9900, 850], [24900, 2200]]);
  });
  it('caps the selected reference clip at 30 seconds', () => {
    expect(previewClipDuration(75, 10, 70)).toBe(30);
  });
  it('uses the actual source length and selected interval', () => {
    expect(previewClipDuration(12, 0, 30)).toBe(12);
    expect(previewClipDuration(50, 20, 35)).toBe(15);
  });
  it('rejects unreadable and reversed intervals', () => {
    expect(previewClipDuration(NaN, 0, 10)).toBe(0);
    expect(previewClipDuration(30, 20, 10)).toBe(0);
  });
});