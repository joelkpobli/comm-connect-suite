import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { listYearEndRecipients, previewYearEndOffer, sendYearEndOffer, sendYearEndTest } from '@/lib/weechat/founder.functions';
import { CAMERA_SWAP_GIFT_MINUTES } from '@/lib/weechat/gifts';

export function FounderYearEndOffer() {
  const list = useServerFn(listYearEndRecipients), preview = useServerFn(previewYearEndOffer);
  const send = useServerFn(sendYearEndOffer), test = useServerFn(sendYearEndTest);
  const qc = useQueryClient();
  const [consent, setConsent] = useState(false), [progress, setProgress] = useState('');
  const query = useQuery({ queryKey: ['founder-year-end'], queryFn: () => list({ data: { page: 1 } }) });
  const draft = useMutation({ mutationFn: (locale: 'fr' | 'en') => preview({ data: { locale } }) });
  const trial = useMutation({ mutationFn: () => test({ data: { locale: 'fr' } }) });
  const delivery = useMutation({
    mutationFn: async () => {
      if (!consent || !query.data?.canSend) throw new Error('Send not approved');
      let sent = 0, skipped = 0, failed = 0, stop = '';
      const invalid: string[] = [];
      for (let page = 1; page <= 10000; page++) {
        const batch = await list({ data: { page } });
        if (!batch.canSend) { stop = ' Envoi arrêté : offre terminée ou site non publié.'; break; }
        for (const row of batch.rows) {
          setProgress(`En cours : ${sent} envoyé(s), ${skipped} écarté(s)… Gardez cette page ouverte.`);
          const outcome = await send({ data: { userId: row.userId, consent: true } });
          if (outcome.result === 'sent') sent++;
          else if (outcome.result === 'invalid') invalid.push(row.email);
          else if (outcome.result === 'skipped' || outcome.result === 'duplicate') skipped++;
          else { failed++; stop = outcome.status === 429 ? ' Limite Resend atteinte : reprenez plus tard.' : ' Envoi arrêté : vérifiez le suivi Resend avant de reprendre.'; break; }
          await new Promise(resolve => setTimeout(resolve, 600));
        }
        if (stop || !batch.hasNext) break;
        if (page === 10000) throw new Error('Campaign pagination limit reached');
      }
      const rejected = invalid.length ? ` Adresse(s) invalide(s), ignorée(s) : ${invalid.join(', ')}.` : '';
      return `Terminé : ${sent} envoyé(s), ${skipped} écarté(s), ${failed} non confirmé(s).${rejected}${stop}`;
    },
    onSuccess: result => { setProgress(result); setConsent(false); },
    onError: () => setProgress('Envoi interrompu. Vérifiez Resend puis reprenez : les envois déjà réservés ne seront pas répétés.'),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['founder-year-end'] }); },
  });
  return <section className="space-y-3 rounded-xl border border-border bg-card p-4">
    <h2 className="font-semibold">Mise à jour du logiciel et offre de fin d’année</h2>
    <p className="text-sm font-semibold text-primary">Nouvel envoi, y compris à ceux qui ont reçu la première offre. Envoyez-le après la publication du site et la sortie de la nouvelle version Windows.</p>
    <p className="text-sm text-muted-foreground">Un seul e-mail par inscrit confirmé ayant accepté les offres, dans sa langue, hors désinscrits et comptes suspendus. Tous les inscrits sont parcourus, pas seulement les abandons. Aucun envoi automatique.</p>
    <p className="text-sm">Les {CAMERA_SWAP_GIFT_MINUTES} minutes de Swap Live sont ajoutées automatiquement à l’activation de la caméra, une seule fois par compte : n’ajoutez rien à la main.</p>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={delivery.isPending || draft.isPending} onClick={() => draft.mutate('fr')}>Aperçu français</Button>
      <Button size="sm" variant="outline" disabled={delivery.isPending || draft.isPending} onClick={() => draft.mutate('en')}>Aperçu anglais</Button>
      <Button size="sm" variant="outline" disabled={delivery.isPending || trial.isPending} onClick={() => trial.mutate()}>M’envoyer le test de l’offre</Button>
    </div>
    {trial.data && <p role="status" className="text-sm">{trial.data.detail}</p>}
    {(trial.isError || draft.isError) && <p role="alert">Test ou aperçu indisponible. Réessayez plus tard.</p>}
    {query.isPending ? <p>Vérification des destinataires…</p> : query.isError ? <p role="alert">Liste indisponible. Aucun envoi possible.</p> : <>
      {!query.data?.canSend && <p className="text-sm">L’envoi est disponible sur www.weechat.online après publication, pendant la promotion uniquement.</p>}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} disabled={delivery.isPending} onChange={e => setConsent(e.target.checked)} /><span>Je confirme l’accord promotionnel de tous les destinataires de cette offre.</span></label>
      <Button className="h-auto whitespace-normal" disabled={!consent || !query.data?.canSend || delivery.isPending || query.isFetching} onClick={() => delivery.mutate()}>{delivery.isPending ? 'Envoi de l’offre en cours…' : 'Envoyer l’offre aux inscrits éligibles'}</Button>
      <p className="text-xs text-muted-foreground">Gardez cette page ouverte pendant l’envoi. Une reprise ignore les messages déjà envoyés ou réservés.</p>
    </>}
    {progress && <p role="status" className="text-sm">{progress}</p>}
    {draft.data && <div className="space-y-2"><p className="break-words text-sm">Objet : {draft.data.subject}</p><iframe title="Aperçu de l’offre de fin d’année" sandbox="" referrerPolicy="no-referrer" srcDoc={draft.data.html} className="h-[650px] w-full rounded-lg border border-border bg-white" /></div>}
  </section>;
}