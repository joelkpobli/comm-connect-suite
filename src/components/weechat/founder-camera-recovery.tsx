import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { listCameraRecoveryDrafts, previewCameraRecovery, sendCameraRecovery, sendCameraRecoveryTest } from '@/lib/weechat/founder.functions';
import { RECOVERY_STEPS, type RecoveryStep } from '@/lib/weechat/camera-recovery';
import { whatsappUrl } from '@/lib/weechat/whatsapp-number';

const LABEL: Record<RecoveryStep, string> = { '1h': 'Relance 1', '24h': 'Relance 2', '72h': 'Dernière relance' };
const date = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export function FounderCameraRecovery() {
  const list = useServerFn(listCameraRecoveryDrafts), preview = useServerFn(previewCameraRecovery);
  const send = useServerFn(sendCameraRecovery), test = useServerFn(sendCameraRecoveryTest);
  const query = useQuery({ queryKey: ['founder-camera-recovery'], queryFn: () => list() });
  const draft = useMutation({ mutationFn: (input: { data: { userId: string; step: RecoveryStep } }) => preview(input) });
  const trial = useMutation({ mutationFn: () => test({ data: { step: '1h' } }) });
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState('');
  const [sending, setSending] = useState(false);
  const rows = query.data?.rows ?? [];
  const due = rows.filter(row => row.next);

  async function sendAll() {
    const batch = due;
    setSending(true);
    let sent = 0, skipped = 0, failed = 0, stop = '';
    const invalid: string[] = [];
    for (const [index, row] of batch.entries()) {
      setProgress(`Envoi ${index + 1} sur ${batch.length}…`);
      try {
        const outcome = await send({ data: { userId: row.userId, step: row.next!, consent: true } });
        if (outcome.result === 'sent') sent += 1;
        else if (outcome.result === 'invalid') invalid.push(row.email);
        else if (outcome.result === 'skipped' || outcome.result === 'duplicate') skipped += 1;
        else failed += 1;
        if (outcome.result === 'preview') stop = ' Envoyez depuis le site publié www.weechat.online.';
        if (outcome.status === 429) stop = ' Limite d’envoi Resend atteinte : reprenez plus tard.';
        else if (outcome.result === 'refused' && !sent) stop = ` Resend a refusé l’envoi : ${outcome.detail ?? ''}`;
      } catch { failed += 1; stop = ' Connexion interrompue : actualisez avant de reprendre.'; }
      if (stop) break;
      // Resend accepts only a few requests per second.
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    const rejected = invalid.length ? ` Adresse(s) invalide(s), ignorée(s) : ${invalid.join(', ')}.` : '';
    setProgress(`Terminé : ${sent} envoyé(s), ${skipped} écarté(s) après vérification, ${failed} non confirmé(s).${rejected}${stop}`);
    setConsent(false);
    setSending(false);
    void query.refetch();
  }

  return <section className="space-y-3 rounded-xl border border-border bg-card p-4">
    <h2 className="font-semibold">Relances caméra</h2>
    <p className="text-sm text-muted-foreground">Chaque envoi adresse au plus un e-mail par personne : la relance 1, puis la 2 au moins 23 h plus tard, puis la dernière au moins 48 h après. Les acheteurs, les désinscrits et les comptes non confirmés ou suspendus sont écartés.</p>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => { draft.reset(); void query.refetch(); }}>Actualiser</Button>
      <Button size="sm" variant="outline" disabled={trial.isPending} onClick={() => trial.mutate()}>{trial.isPending ? 'Envoi du test…' : 'M’envoyer un test'}</Button>
    </div>
    {trial.data && <p role="status" className="text-sm">{trial.data.ok ? `Test envoyé à ${trial.data.email}.` : `Test non envoyé : ${trial.data.detail}`}</p>}
    {trial.isError && <p role="alert" className="text-sm text-destructive">Test indisponible. Réessayez plus tard.</p>}
    {query.data && <div className="space-y-2 rounded-lg border border-border p-3">
      {!query.data.canSend && <p className="text-sm">Ceci est l’aperçu de développement : publiez le site, puis envoyez les relances depuis www.weechat.online.</p>}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} disabled={sending} onChange={e => setConsent(e.target.checked)} /><span>Je confirme que ces {due.length} personnes ont accepté de recevoir les e-mails de Weechat.</span></label>
      <Button disabled={!consent || !due.length || sending || query.isFetching || !query.data.canSend} onClick={() => void sendAll()}>Envoyer la relance à {due.length} personne(s)</Button>
      {progress && <p role="status" className="text-sm">{progress}</p>}
    </div>}
    {query.isPending ? <p>Chargement des dossiers…</p> : query.isError ? <p role="alert">Liste complète indisponible. Réessayez plus tard ; aucun envoi n’a été fait.</p> : !rows.length ? <p>Aucun dossier caméra à relancer.</p> : <div className="space-y-3">{rows.map(row => <div key={row.userId} className="space-y-2 border-t border-border pt-3">
      <p className="break-all text-sm font-medium">{row.name || row.email} {row.name && <span className="font-normal text-muted-foreground">· {row.email}</span>}</p>
      {row.whatsapp && <a className="text-sm text-primary underline" href={whatsappUrl(row.whatsapp)} target="_blank" rel="noreferrer">Écrire sur WhatsApp ({row.whatsapp})</a>}
      <p className="text-xs text-muted-foreground">{row.locale.toUpperCase()} · Première tentative : {date(row.abandonedAt)}
        {row.sent.map(s => ` · ${LABEL[s.step as RecoveryStep]} ${s.status === 'sent' ? 'envoyée' : 'à vérifier dans Resend'} le ${date(s.at)}`)}
        {row.unsubscribed ? ' · Désinscrit' : row.next ? ` · Prête : ${LABEL[row.next]}` : ' · Rien à envoyer maintenant'}</p>
      <div className="flex flex-wrap gap-2">{RECOVERY_STEPS.map(step => <Button key={step} variant="outline" size="sm" disabled={draft.isPending} onClick={() => draft.mutate({ data: { userId: row.userId, step } })}>Aperçu {step}</Button>)}</div>
    </div>)}</div>}
    {draft.isError && <p role="alert">Aperçu indisponible : le compte a peut-être changé. Actualisez la liste.</p>}
    {draft.data && <div className="space-y-2 border-t border-border pt-3"><p className="text-sm font-medium">Objet : {draft.data.subject}</p><iframe title="Aperçu de la relance caméra" sandbox="" referrerPolicy="no-referrer" srcDoc={draft.data.html} className="h-[650px] w-full rounded-lg border border-border bg-white" /></div>}
  </section>;
}
