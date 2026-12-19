import { describe, expect, it } from 'vitest';
import { suggestEmailCorrection } from '@/lib/weechat/email-suggestion';

describe('Local email suggestions', () => {
  it.each([
    ['Alice+tag@gamil.com', 'Alice+tag@gmail.com'],
    ['alice@GMIAL.COM', 'alice@gmail.com'],
    [' alice@gmail.con ', 'alice@gmail.com'],
    ['alice@hotmial.com', 'alice@hotmail.com'],
    ['alice@outlok.com', 'alice@outlook.com'],
    ['alice@yaho.com', 'alice@yahoo.com'],
  ])('suggests a known typo in %s without changing the local part', (input, expected) => {
    expect(suggestEmailCorrection(input)).toBe(expected);
  });
  it.each(['alice@gmail.com', 'alice@hotmail.fr', 'alice@company.com', 'alice@proton.me', 'alice@yahoo.co.uk'])('leaves valid or unfamiliar domains alone: %s', input => {
    expect(suggestEmailCorrection(input)).toBeNull();
  });
  it.each(['', 'alice', 'alice@@gamil.com', 'alice @gamil.com', '<script>@gamil.com', `${'a'.repeat(256)}@gamil.com`])('does not suggest a correction for invalid input', input => {
    expect(suggestEmailCorrection(input)).toBeNull();
  });
});