import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { profileQuery } from '@/lib/weechat/profile-query';
import { dismissWhatsappPrompt, saveWhatsapp } from '@/lib/weechat/profile.functions';
import { toWhatsappNumber, WHATSAPP_COUNTRIES } from '@/lib/weechat/whatsapp-number';

export const whatsappWhy = (en: boolean) => en
  ? 'Leave it for personal help: we can guide you through installation and setup, by message or video call, and unblock you before or after a purchase. Optional. Only the Weechat team sees it.'
  : 'Laissez-le pour un accompagnement personnalisé : nous pouvons vous guider pour l’installation et la configuration, par message ou en appel vidéo, et vous débloquer avant ou après un achat. Facultatif. Seule l’équipe Weechat le voit.';

/** Not a <form>: it is also used inside the settings form. */
export function WhatsappField({ en, current }: { en: boolean; current: string | null }) {
  const client = useQueryClient(); const save = useServerFn(saveWhatsapp);
  const [iso, setIso] = useState('CI');
  const [typed, setTyped] = useState('');
  const [invalid, setInvalid] = useState(false);
  const mutation = useMutation({
    mutationFn: (number: string | null) => save({ data: { number } }),
    onSuccess: (_, number) => {
      setTyped('');
      client.setQueryData(profileQuery.queryKey, old => old ? { ...old, whatsapp_number: number } : old);
      void client.invalidateQueries({ queryKey: profileQuery.queryKey });
    },
  });
  const submit = () => {
    const number = toWhatsappNumber(iso, typed);
    setInvalid(!number);
    if (number) mutation.mutate(number);
  };
  const names = new Intl.DisplayNames([en ? 'en' : 'fr'], { type: 'region' });
  return <div className="grid min-w-0 gap-2 text-sm">
    {current && <p role="status" className="flex flex-wrap items-center gap-2"><Check size={16} className="text-primary" />{en ? 'Your number:' : 'Votre numéro :'} <strong>{current}</strong><Button type="button" size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => mutation.mutate(null)}>{en ? 'Remove' : 'Retirer'}</Button></p>}
    <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
      <select aria-label={en ? 'Country' : 'Pays'} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-foreground" value={iso} onChange={e => setIso(e.target.value)}>
        {WHATSAPP_COUNTRIES.map(c => <option key={c.iso} value={c.iso}>{names.of(c.iso)} (+{c.dial})</option>)}
      </select>
      <Input type="tel" inputMode="tel" autoComplete="tel-national" aria-label={en ? 'WhatsApp number' : 'Numéro WhatsApp'} placeholder={en ? 'WhatsApp number' : 'Numéro WhatsApp'} value={typed} maxLength={24} className="h-10"
        onChange={e => { setTyped(e.target.value); setInvalid(false); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }} />
    </div>
    {invalid && <p role="alert" className="text-destructive">{en ? 'This number is incomplete or not valid.' : 'Ce numéro est incomplet ou incorrect.'}</p>}
    {mutation.isError && <p role="alert" className="text-destructive">{en ? 'Not saved. Please try again.' : 'Numéro non enregistré. Réessayez.'}</p>}
    <Button type="button" variant="secondary" disabled={!typed.trim() || mutation.isPending} onClick={submit}>{mutation.isPending ? '…' : (en ? 'Save my number' : 'Enregistrer mon numéro')}</Button>
  </div>;
}

/** Shown once after sign-up; “Later” or closing it never shows it again. */
export function WhatsappPrompt({ en }: { en: boolean }) {
  const client = useQueryClient(); const dismiss = useServerFn(dismissWhatsappPrompt);
  const later = () => {
    client.setQueryData(profileQuery.queryKey, old => old ? { ...old, whatsapp_prompt_dismissed_at: new Date().toISOString() } : old);
    void dismiss().catch(() => {});
  };
  return <Dialog open onOpenChange={open => { if (!open) later(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg">
      <DialogTitle>{en ? 'Your WhatsApp number' : 'Votre numéro WhatsApp'}</DialogTitle>
      <DialogDescription>{whatsappWhy(en)}</DialogDescription>
      <WhatsappField en={en} current={null} />
      <Button type="button" variant="ghost" onClick={later}>{en ? 'Later' : 'Plus tard'}</Button>
    </DialogContent>
  </Dialog>;
}
