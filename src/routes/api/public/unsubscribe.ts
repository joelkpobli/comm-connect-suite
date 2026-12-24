// Public unsubscribe page for promotional e-mails. The signed link is the caller's proof; nothing private is returned.
import { createFileRoute } from '@tanstack/react-router';
import { validUnsubscribe } from '@/lib/weechat/marketing-unsubscribe.server';

const page = (status: number, title: string, body: string) => new Response(
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Weechat</title></head><body style="font-family:Segoe UI,Arial,sans-serif;background:#070B12;color:#fff;margin:0;padding:48px 20px;text-align:center"><p style="font-size:22px;font-weight:700">Weechat</p><h1 style="font-size:22px">${title}</h1>${body}</body></html>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
);

async function verified(request: Request) {
  const params = new URL(request.url).searchParams;
  const userId = params.get('u') ?? '', token = params.get('t') ?? '';
  return await validUnsubscribe(userId, token) ? { userId, token } : null;
}

const invalid = () => page(400, 'Lien invalide / Invalid link', '<p>Utilisez le lien présent dans votre e-mail.<br>Please use the link from your e-mail.</p>');

export const Route = createFileRoute('/api/public/unsubscribe')({
  server: {
    handlers: {
      // A visit only asks for confirmation: mail scanners open links on their own.
      GET: async ({ request }) => {
        const link = await verified(request);
        if (!link) return invalid();
        return page(200, 'Se désinscrire / Unsubscribe', `<p>Ne plus recevoir les e-mails promotionnels de Weechat ?<br>Stop receiving promotional e-mails from Weechat?</p><form method="post" action="/api/public/unsubscribe?u=${link.userId}&amp;t=${link.token}"><button type="submit" style="background:#19B5FE;color:#070B12;border:0;border-radius:8px;padding:14px 22px;font-size:16px;font-weight:700">Confirmer / Confirm</button></form>`);
      },
      POST: async ({ request }) => {
        const link = await verified(request);
        if (!link) return invalid();
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { error } = await supabaseAdmin.from('marketing_unsubscribes').upsert({ user_id: link.userId }, { onConflict: 'user_id', ignoreDuplicates: true });
        if (error) { console.error('unsubscribe failed', error.message); return page(500, 'Réessayez / Please retry', '<p>La demande n’a pas été enregistrée.<br>Your request was not saved.</p>'); }
        return page(200, 'C’est fait / Done', '<p>Vous ne recevrez plus nos e-mails promotionnels.<br>You will no longer receive our promotional e-mails.</p>');
      },
    },
  },
});
