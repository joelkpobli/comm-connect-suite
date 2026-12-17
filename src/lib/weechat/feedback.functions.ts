import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { feedbackSchema } from './feedback';

/** Saves the caller's own opinion; a second answer on the same subject replaces the first. */
export const saveFeedback = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => feedbackSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from('member_feedback').upsert({
      user_id: context.userId, kind: data.kind, topic: data.topic,
      rating: data.kind === 'rating' ? data.rating : null,
      comment: data.comment || null, locale: data.locale, updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,kind,topic' });
    if (error) { console.error('[feedback] save failed'); return { saved: false } as const; }
    return { saved: true } as const;
  });

/** Founder view: every opinion with the member's e-mail, newest first. */
export const listFeedback = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: isAdmin } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!isAdmin) throw new Error('Forbidden');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const [{ data: rows, error }, users] = await Promise.all([
    supabaseAdmin.from('member_feedback').select('id, user_id, kind, topic, rating, comment, locale, updated_at').order('updated_at', { ascending: false }).limit(500),
    supabaseAdmin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  if (error) throw new Error('Avis indisponibles');
  const emails = new Map((users.data?.users ?? []).map((u) => [u.id, u.email ?? '']));
  return (rows ?? []).map((r) => ({ id: r.id, kind: r.kind, topic: r.topic, rating: r.rating, comment: r.comment, locale: r.locale, at: r.updated_at, email: emails.get(r.user_id) ?? '' }));
});
