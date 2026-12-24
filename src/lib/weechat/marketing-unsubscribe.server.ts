// Signed personal unsubscribe links for promotional e-mails (server only).
const SITE = 'https://www.weechat.online';

async function sign(userId: string) {
  const secret = process.env['MARKETING_UNSUBSCRIBE_SECRET'];
  if (!secret) throw new Error('MARKETING_UNSUBSCRIBE_SECRET is not configured');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`unsubscribe:${userId}`)));
  return Array.from(mac, b => b.toString(16).padStart(2, '0')).join('');
}

export async function unsubscribeUrl(userId: string) {
  return `${SITE}/api/public/unsubscribe?u=${userId}&t=${await sign(userId)}`;
}

export async function validUnsubscribe(userId: string, token: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(userId) || !/^[0-9a-f]{64}$/.test(token)) return false;
  const expected = await sign(userId);
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
