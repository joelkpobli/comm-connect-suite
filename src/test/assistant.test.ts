import { describe, it, expect, vi } from 'vitest';
import { askSchema, quickAnswers, ticketSchema, splitReply, DAILY_QUESTIONS_PER_VISITOR, DAILY_QUESTIONS_TOTAL } from '@/lib/weechat/assistant';
import { answerQuestion, buildMessages, visitorBucket } from '@/lib/weechat/assistant.server';
import { assistantKnowledge } from '@/lib/weechat/assistant-knowledge';
import { audioPlans } from '@/lib/weechat/landing-copy';
const input = { locale: 'fr' as const, messages: [{ role: 'user' as const, text: 'Comment devenir affilié ?' }] };
describe('Assistant Weechat', () => {
  it('limite les questions écrites et refuse une dernière réponse à la place d’une question', () => {
    expect(askSchema.safeParse(input).success).toBe(true);
    expect(askSchema.safeParse({ ...input, messages: [{ role: 'user', text: 'a'.repeat(501) }] }).success).toBe(false);
    expect(askSchema.safeParse({ ...input, messages: [{ role: 'assistant', text: 'bonjour' }] }).success).toBe(false);
  });
  it('relie les connaissances aux packs audio du site', () => {
    for (const p of audioPlans) { expect(assistantKnowledge()).toContain(p.price.XOF); expect(assistantKnowledge()).toContain(p.name); }
    expect(assistantKnowledge()).toContain('20 % de commission sur le premier pack');
    expect(assistantKnowledge()).toContain('frais d’envoi déduits du gain');
  });
  it('présente les mêmes sujets gratuits dans les deux langues', () => {
    expect(quickAnswers('fr').map(a => a.id)).toEqual(quickAnswers('en').map(a => a.id));
    expect(quickAnswers('fr').find(a => a.id === 'affiliate')?.a).toContain('une seule fois');
    expect(quickAnswers('en').find(a => a.id === 'affiliate')?.a).toContain('paid once per referral');
  });
  it('limite le contexte envoyé aux six derniers messages', () => {
    const messages = Array.from({ length: 10 }, (_, i) => ({ role: 'user' as const, text: `message ${i}` }));
    const built = buildMessages({ ...input, messages });
    expect(built).toHaveLength(7); expect(built[1]?.content).toBe('message 4');
  });
  it('ne dépense rien sans clés ni quand la limite est atteinte', async () => {
    const fetcher = vi.fn<typeof fetch>(); const take = vi.fn().mockResolvedValue(false);
    expect(await answerQuestion(input, '127.0.0.1', { key: undefined, gatewayKey: undefined, take, fetch: fetcher })).toEqual({ status: 'unavailable' });
    expect(await answerQuestion(input, '127.0.0.1', { key: 'test', gatewayKey: 'test', take, fetch: fetcher })).toEqual({ status: 'limit' });
    expect(fetcher).not.toHaveBeenCalled(); expect(take).toHaveBeenCalledWith(expect.stringMatching(/^ask:/), DAILY_QUESTIONS_PER_VISITOR);
  });
  it('applique aussi le plafond général', async () => {
    const take = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false); const fetcher = vi.fn<typeof fetch>();
    expect(await answerQuestion(input, '1.2.3.4', { key: 'test', gatewayKey: 'test', take, fetch: fetcher })).toEqual({ status: 'busy' });
    expect(take).toHaveBeenCalledWith('ask:all', DAILY_QUESTIONS_TOTAL); expect(fetcher).not.toHaveBeenCalled();
  });
  it('propose un ticket quand la réponse demande une intervention humaine', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'Laissez un ticket. [TICKET]' } }] })));
    const result = await answerQuestion(input, '1.2.3.4', { key: 'test', gatewayKey: 'test', take: async () => true, fetch: fetcher });
    expect(result).toEqual({ status: 'ok', text: 'Laissez un ticket.', escalate: true });
    expect(splitReply('Bonjour')).toEqual({ text: 'Bonjour', escalate: false });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/udc_deepseek/chat/completions');
  });
  it('ne rejoue pas un appel fournisseur refusé', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('denied', { status: 403 }));
    expect(await answerQuestion(input, '1.2.3.4', { key: 'test', gatewayKey: 'test', take: async () => true, fetch: fetcher })).toEqual({ status: 'error' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('valide les tickets et rejette un formulaire piégé ou trop long', () => {
    expect(ticketSchema.safeParse({ locale: 'en', contact: 'user@example.com', message: 'Help me please' }).success).toBe(true);
    expect(ticketSchema.safeParse({ locale: 'fr', contact: 'x', message: 'hello', website: 'bot' }).success).toBe(false);
  });
  it('ne conserve pas l’adresse dans le compteur et change de signature chaque jour', async () => {
    const first = await visitorBucket('1.2.3.4', '2026-12-21');
    expect(first).not.toContain('1.2.3.4'); expect(first).not.toBe(await visitorBucket('1.2.3.4', '2026-12-22'));
  });
});
