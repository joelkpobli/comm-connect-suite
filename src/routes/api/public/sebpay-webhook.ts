import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { fulfillSebpaySession, verifySebpaySignature } from '@/lib/weechat/sebpay.server';

// SebPay webhook: verify X-SebPay-Webhook-Signature (signing secret) over the raw body, then re-read the
// checkout session from SebPay (source of truth) before crediting anything.
const payload = z.object({ checkout_session_id: z.string().min(4).max(120).optional().nullable(), status: z.string().max(30).optional() }).passthrough();

export const Route = createFileRoute('/api/public/sebpay-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!process.env['SEBPAY_SECRET_KEY'] || !process.env['SEBPAY_WEBHOOK_SECRET']) return new Response('Not configured', { status: 503 });
        const raw = await request.text();
        if (!(await verifySebpaySignature(raw, request.headers.get('x-sebpay-webhook-signature')))) return new Response('Invalid signature', { status: 401 });
        let body: z.infer<typeof payload>;
        try { body = payload.parse(JSON.parse(raw)); } catch { return new Response('Bad request', { status: 400 }); }
        // Only hosted-checkout events carry a session. A rejected one is re-read too, so the journal shows it as dropped.
        if (!body.checkout_session_id) return new Response('ok');
        try { const r = await fulfillSebpaySession(body.checkout_session_id); if (r.status === 'failed' || r.status === 'pending') return new Response('Retry', { status: 500 }); } catch { return new Response('Retry', { status: 500 }); }
        return new Response('ok');
      },
    },
  },
});
