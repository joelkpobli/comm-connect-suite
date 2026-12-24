import { describe, expect, it } from 'vitest';
import { recoveryCandidates, canPrepareRecovery, dueRecoverySteps } from '@/lib/weechat/camera-recovery';
const first = '2026-12-24T00:00:00Z';
const now = Date.parse(first);
describe('Préparation des relances caméra', () => {
  it('garde une personne et la première tentative malgré plusieurs abandons', () => {
    expect(recoveryCandidates([{ user_id: 'a', status: 'open', created_at: first }, { user_id: 'a', status: 'failed', created_at: '2026-12-24T01:00:00Z' }])).toEqual([{ userId: 'a', abandonedAt: first }]);
  });
  it('exclut tous les abandons de la personne dès un achat caméra confirmé', () => {
    expect(recoveryCandidates([{ user_id: 'a', status: 'open', created_at: first }, { user_id: 'a', status: 'paid', created_at: first }])).toEqual([]);
  });
  it('exclut une licence déjà active', () => {
    expect(canPrepareRecovery({ email: 'a@example.com', email_confirmed_at: first, app_metadata: { camera_license: true } }, now)).toBe(false);
  });
  it('exclut un compte non confirmé', () => {
    expect(canPrepareRecovery({ email: 'a@example.com', app_metadata: {} }, now)).toBe(false);
  });
  it('exclut un compte suspendu', () => {
    expect(canPrepareRecovery({ email: 'a@example.com', email_confirmed_at: first, banned_until: '2027-01-01T00:00:00Z', app_metadata: {} }, now)).toBe(false);
  });
  it('accepte un compte confirmé sans licence et non suspendu', () => {
    expect(canPrepareRecovery({ email: 'a@example.com', email_confirmed_at: first, app_metadata: {} }, now)).toBe(true);
  });
  it.each([ [0, []], [1, ['1h']], [24, ['1h', '24h']], [72, ['1h', '24h', '72h']], [200, ['1h', '24h', '72h']] ])('ne propose que les étapes atteintes à %s h, jamais après le dernier rappel', (hours, expected) => {
    expect(dueRecoverySteps(first, now + Number(hours) * 3600_000)).toEqual(expected);
  });
});
