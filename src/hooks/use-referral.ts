import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { claimReferral } from '@/lib/weechat/affiliate.functions';
import { REF_STORAGE_KEY, normalizeCode } from '@/lib/weechat/affiliate';

/**
 * Remembers the partner code of a `?ref=CODE` visit on this device, then attaches the account to
 * that partner at the first sign-in (e-mail or Google). The server decides whether it counts.
 */
export function useReferralCapture(userId: string | undefined) {
  const claim = useServerFn(claimReferral); const queryClient = useQueryClient();
  useEffect(() => {
    const code = normalizeCode(new URLSearchParams(window.location.search).get('ref'));
    if (code) localStorage.setItem(REF_STORAGE_KEY, code);
  }, []);
  useEffect(() => {
    if (!userId) return;
    const code = normalizeCode(localStorage.getItem(REF_STORAGE_KEY));
    if (!code) return;
    let cancelled = false;
    claim({ data: { code } }).then(r => {
      // Keep the code only when the attempt could not be decided, so a later visit retries it.
      if (cancelled || (!r.ok && r.reason === 'failed')) return;
      localStorage.removeItem(REF_STORAGE_KEY);
      if (r.ok) queryClient.invalidateQueries({ queryKey: ['my-referral'] });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [userId, claim, queryClient]);
}
