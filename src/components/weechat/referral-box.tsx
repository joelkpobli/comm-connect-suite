import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { claimReferral, getMyReferral } from '@/lib/weechat/affiliate.functions';
import { REFERRAL_DISCOUNT_PCT } from '@/lib/weechat/affiliate';

/** Top-up screen: shows the referral reduction when it applies, or lets a new buyer enter a partner code. */
export function ReferralBox({ en }: { en: boolean }) {
  const load = useServerFn(getMyReferral), claim = useServerFn(claimReferral); const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['my-referral'], queryFn: () => load() });
  const [code, setCode] = useState(''); const [error, setError] = useState('');
  const m = useMutation({ mutationFn: () => claim({ data: { code } }), onSuccess: r => {
    if (r.ok) { setError(''); qc.invalidateQueries({ queryKey: ['my-referral'] }); return; }
    setError(r.reason === 'self' ? (en ? 'You cannot use your own code.' : 'Vous ne pouvez pas utiliser votre propre code.') : r.reason === 'not_new' ? (en ? 'The code is for a first pack only.' : 'Le code est réservé au premier pack.') : (en ? 'This code is not valid.' : 'Ce code n’est pas valide.'));
  }, onError: () => setError(en ? 'Could not check the code. Try again.' : 'Vérification impossible. Réessayez.') });
  if (!data || (!data.discount && !data.canEnterCode)) return null;
  if (data.discount) return <p role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-primary/40 bg-card p-3 text-sm"><Gift size={18} className="shrink-0 text-primary" /><span><strong>{en ? `${REFERRAL_DISCOUNT_PCT}% off your first pack.` : `${REFERRAL_DISCOUNT_PCT} % de réduction sur votre premier pack.`}</strong> {en ? 'Applied automatically when you pay by Mobile Money. Not valid on the camera licence.' : 'Appliquée automatiquement au paiement par Mobile Money. Non valable sur la licence caméra.'}</span></p>;
  return <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); if (code.trim()) m.mutate(); }}>
    <label htmlFor="promo-code" className="text-sm text-muted-foreground">{en ? 'Promo code' : 'Code promo'}</label>
    <Input id="promo-code" className="h-9 w-40 uppercase" maxLength={16} value={code} onChange={e => setCode(e.target.value)} />
    <Button type="submit" size="sm" variant="outline" disabled={m.isPending || !code.trim()}>{en ? 'Apply' : 'Appliquer'}</Button>
    {error && <span role="alert" className="text-sm text-destructive">{error}</span>}
  </form>;
}
