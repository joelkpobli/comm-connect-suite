// Weechat assistant: public question and ticket (both limited per visitor and per day), founder-only ticket list.
import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader, getRequestIP } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { DAILY_TICKETS_PER_VISITOR, askSchema, ticketSchema } from './assistant';

const callerAddress = () => getRequestHeader('cf-connecting-ip') ?? getRequestIP({ xForwardedFor: true }) ?? 'unknown';

async function quota() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return async (bucket: string, limit: number) => {
    const { data, error } = await supabaseAdmin.rpc('assistant_take', { p_bucket: bucket, p_limit: limit });
    // A counter that cannot be read must never open unlimited use of the paid key.
    return !error && data === true;
  };
}

export const askAssistant = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => askSchema.parse(input))
  .handler(async ({ data }) => {
    const { answerQuestion, ASSISTANT_PROVIDER } = await import('./assistant.server');
    return answerQuestion(data, callerAddress(), { key: process.env[ASSISTANT_PROVIDER.keyEnv], gatewayKey: process.env['LOVABLE_API_KEY'], take: await quota(), fetch });
  });

export const submitTicket = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => ticketSchema.parse(input))
  .handler(async ({ data }) => {
    const { visitorBucket } = await import('./assistant.server');
    const take = await quota();
    if (!(await take(`ticket:${await visitorBucket(callerAddress())}`, DAILY_TICKETS_PER_VISITOR))) return { saved: false, reason: 'limit' } as const;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('support_tickets').insert({
      contact: data.contact, message: data.message, locale: data.locale, page: data.page ?? null, transcript: data.transcript ?? [],
    });
    if (error) { console.error('[assistant] ticket not saved'); return { saved: false, reason: 'error' } as const; }
    return { saved: true } as const;
  });

async function founderClient(context: { supabase: { rpc: (name: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null }> }; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!isAdmin) throw new Error('Forbidden');
  return (await import('@/integrations/supabase/client.server')).supabaseAdmin;
}

export const listTickets = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const admin = await founderClient(context);
  const { data, error } = await admin.from('support_tickets').select('id, contact, message, locale, page, transcript, handled, created_at').order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error('Tickets indisponibles');
  return (data ?? []).map(t => ({
    id: t.id, contact: t.contact, message: t.message, locale: t.locale, page: t.page, handled: t.handled, at: t.created_at,
    transcript: z.array(z.object({ role: z.string(), text: z.string() })).catch([]).parse(t.transcript),
  }));
});

export const setTicketHandled = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), handled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const admin = await founderClient(context);
    const { error } = await admin.from('support_tickets').update({ handled: data.handled }).eq('id', data.id);
    if (error) throw new Error('Mise à jour impossible');
    return { ok: true } as const;
  });
