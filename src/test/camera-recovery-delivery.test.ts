import { afterEach, describe, expect, it, vi } from 'vitest';
import { deliverRecovery, sendViaResend, type SendOutcome } from '@/lib/weechat/camera-recovery.server';
import { isPublishedHost, nextRecoveryStep } from '@/lib/weechat/camera-recovery';
import { unsubscribeUrl, validUnsubscribe } from '@/lib/weechat/marketing-unsubscribe.server';

afterEach(() => vi.unstubAllEnvs());
const t0 = Date.parse('2026-12-24T00:00:00Z'), hour = 3600_000;
const at = (hours: number) => new Date(t0 + hours * hour).toISOString();

describe('une seule relance par étape et par personne', () => {
  it('commence par la première, même pour un abandon ancien', () => {
    expect(nextRecoveryStep(at(0), [], t0 + 100 * hour)).toBe('1h');
  });
  it('espace la deuxième et la dernière après un envoi tardif', () => {
    const first = [{ step: '1h', at: at(100) }];
    expect(nextRecoveryStep(at(0), first, t0 + 101 * hour)).toBeNull();
    expect(nextRecoveryStep(at(0), first, t0 + 124 * hour)).toBe('24h');
    const second = [...first, { step: '24h', at: at(124) }];
    expect(nextRecoveryStep(at(0), second, t0 + 150 * hour)).toBeNull();
    expect(nextRecoveryStep(at(0), second, t0 + 173 * hour)).toBe('72h');
  });
  it('s’arrête après le troisième message', () => {
    expect(nextRecoveryStep(at(0), ['1h', '24h', '72h'].map(step => ({ step, at: at(1) })), t0 + 999 * hour)).toBeNull();
  });

  const ledger = (free: boolean) => ({ reserve: vi.fn().mockResolvedValue(free), confirm: vi.fn(), release: vi.fn() });
  it('n’envoie rien quand l’étape est déjà réservée', async () => {
    const send = vi.fn();
    expect(await deliverRecovery(ledger(false), send)).toEqual({ kind: 'duplicate' });
    expect(send).not.toHaveBeenCalled();
  });
  it('libère l’étape si Resend refuse, la garde si l’envoi est incertain', async () => {
    const refused = ledger(true), unknown = ledger(true);
    await deliverRecovery(refused, async (): Promise<SendOutcome> => ({ kind: 'refused', status: 422, detail: 'x' }));
    await deliverRecovery(unknown, async (): Promise<SendOutcome> => ({ kind: 'unknown' }));
    expect(refused.release).toHaveBeenCalledOnce();
    expect(unknown.release).not.toHaveBeenCalled();
  });
});

it('envoie depuis mail.weechat.online avec la désinscription en un clic', async () => {
  vi.stubEnv('LOVABLE_API_KEY', 'gateway'); vi.stubEnv('RESEND_API_KEY', 'resend');
  vi.stubEnv('RESEND_API_KEY_1', 'obsolete-connection');
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'mail-1' }), { status: 200 }));
  const outcome = await sendViaResend({ to: 'awa@example.com', subject: 's', html: '<p>h</p>', text: 'h', unsubscribe: 'https://www.weechat.online/u' }, 'key-1', fetcher);
  expect(outcome).toEqual({ kind: 'sent', id: 'mail-1' });
  expect(fetcher.mock.calls[0]![0]).toBe('https://connector-gateway.lovable.dev/resend/emails');
  expect(fetcher.mock.calls[0]![1].headers['X-Connection-Api-Key']).toBe('resend');
  const body = JSON.parse(fetcher.mock.calls[0]![1].body as string);
  expect(body.from).toContain('@mail.weechat.online');
  expect(body.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
});

it('n’accepte une désinscription qu’avec le lien personnel signé', async () => {
  vi.stubEnv('MARKETING_UNSUBSCRIBE_SECRET', 'test-secret');
  const id = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222';
  const token = new URL(await unsubscribeUrl(id)).searchParams.get('t')!;
  expect(await validUnsubscribe(id, token)).toBe(true);
  expect(await validUnsubscribe(other, token)).toBe(false);
});

it('réserve l’envoi réel au site publié', () => {
  expect(isPublishedHost('www.weechat.online')).toBe(true);
  expect(isPublishedHost('id-preview--bb7dacc9-4318-4cf0-a3d2-21ed45c5ce4d.lovable.app')).toBe(false);
});
