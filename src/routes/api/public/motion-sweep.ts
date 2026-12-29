import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/motion-sweep')({ server: { handlers: { POST: async ({ request }) => {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!/^[0-9a-f]{64}$/.test(token)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const ok = await supabaseAdmin.rpc('gpu_sweep_token_ok', { p_token: token });
  if (ok.error || ok.data !== true) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const service = await import('@/lib/weechat/motion-transfer.server');
  if (!service.motionConfigured()) return Response.json({ error: 'not_configured' }, { status: 503 });
  await service.sweepMotion();
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
} } } });
