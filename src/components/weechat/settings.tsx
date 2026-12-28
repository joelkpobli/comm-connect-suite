import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { UserRound, ShieldCheck, Languages, Save, Check, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageTitle, Notice, LanguageFlag } from './shared';
import { useDemo } from './provider';
import { profileQuery } from '@/lib/weechat/profile-query';
import { saveProfile } from '@/lib/weechat/profile.functions';
import { profileSchema } from '@/lib/weechat/profile-schema';
import { settingsLabels, profileLabels } from '@/lib/weechat/settings-copy';
import { supabase } from '@/integrations/supabase/client';
import { profileAvatars, profilePhotoBucket, validProfilePhoto } from '@/lib/weechat/profile-avatar';
import { ProfileAvatar } from './profile-avatar';
import { LocalMediaPanel } from './local-media';
import { WhatsappField, whatsappWhy } from './whatsapp-contact';
import { mediaCopy } from '@/lib/weechat/media-copy';

export function SettingsPage() {
  const { data } = useSuspenseQuery(profileQuery);
  const client = useQueryClient(); const save = useServerFn(saveProfile);
  const { locale, setLocale } = useDemo(); const c = settingsLabels[locale];
  const p = profileLabels[locale];
  const [tab, setTab] = useState('profile');
  const [name, setName] = useState(data.display_name ?? '');
  const [voice, setVoice] = useState(data.voice_language);
  const [choice, setChoice] = useState(data.avatar_choice ?? 'initials');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const mutation = useMutation({
    mutationFn: async () => {
      let path = choice === 'photo' ? data.avatar_path : null;
      let uploaded: string | null = null;
      try {
        if (choice === 'photo' && file) {
          const { data: session } = await supabase.auth.getSession();
          const owner = session.session?.user.id;
          if (!owner || !validProfilePhoto(file)) throw new Error('Invalid photo');
          const image = await createImageBitmap(file);
          const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
          const ctx = canvas.getContext('2d');
          if (!ctx) { image.close(); throw new Error('Image unavailable'); }
          const side = Math.min(image.width, image.height);
          ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
          image.close();
          const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Invalid photo')), 'image/webp', .85));
          path = `${owner}/${crypto.randomUUID()}.webp`;
          const result = await supabase.storage.from(profilePhotoBucket).upload(path, blob, { contentType: 'image/webp' });
          if (result.error) throw new Error('Upload failed');
          uploaded = path;
        }
        const parsed = profileSchema.parse({ display_name: name, ui_locale: locale, voice_language: voice, avatar_choice: choice, avatar_path: path });
        const saved = await save({ data: parsed });
        return saved;
      } catch (error) {
        if (uploaded) await supabase.storage.from(profilePhotoBucket).remove([uploaded]);
        throw error;
      }
    },
    onSuccess: async saved => {
      client.setQueryData(profileQuery.queryKey, { ...saved, email: data.email, photoUrl: choice === 'photo' ? preview || data.photoUrl : null });
      await client.invalidateQueries({ queryKey: profileQuery.queryKey });
      if (data.avatar_path && data.avatar_path !== saved.avatar_path) await supabase.storage.from(profilePhotoBucket).remove([data.avatar_path]);
      setFile(null); setFailed(false); setNotice(c.saved);
    },
    onError: () => { setFailed(true); setNotice(c.failed); },
  });
  const busy = mutation.isPending;
  function submit(e: FormEvent) { e.preventDefault(); setNotice(''); setFailed(false); mutation.mutate(); }
  return <><PageTitle title={c.title} subtitle={c.sub} /><div className="settings-layout"><nav className="settings-nav" aria-label={c.categories}>
    {[{ id: 'profile', label: c.profile, icon: UserRound }, { id: 'security', label: c.security, icon: ShieldCheck }, { id: 'language', label: c.language, icon: Languages }, { id: 'media', label: mediaCopy[locale].tab, icon: Camera }].map(n => <Button variant="ghost" aria-pressed={tab === n.id} key={n.id} onClick={() => { setTab(n.id); setNotice(''); }}><n.icon />{n.label}</Button>)}
    </nav><form className="settings-form" onSubmit={submit}>
    {tab === 'profile' && <><h2>{c.personal}</h2><div className="settings-avatar"><ProfileAvatar name={name} choice={choice} photoUrl={preview || data.photoUrl} /><div><strong>{name || p.yourProfile}</strong><small>{p.shared}</small></div></div><fieldset className="profile-choices" disabled={busy}><legend>{p.choose}</legend><div className="profile-avatar-grid">{profileAvatars.map(a => <Button type="button" key={a.id} variant="outline" aria-pressed={choice === a.id} onClick={() => { setChoice(a.id); setFile(null); setNotice(''); }}><ProfileAvatar name={name} choice={a.id} /><span>{a[locale]}</span></Button>)}</div><label className="field"><span>{p.photo}</span><Input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
      const selected = e.target.files?.[0];
      if (!selected) return;
      if (!validProfilePhoto(selected)) { setFailed(true); setNotice(p.invalidPhoto); e.target.value = ''; return; }
      setFile(selected); setChoice('photo'); setNotice(''); setFailed(false);
    }} /></label><p className="profile-note">{p.privatePhoto}</p>{(file || data.avatar_path) && <Button type="button" variant="ghost" onClick={() => { setFile(null); setChoice('initials'); setNotice(''); }}>{p.remove}</Button>}</fieldset><label className="field"><span>{c.name}</span><Input value={name} disabled={busy} maxLength={80} autoComplete="name" onChange={e => setName(e.target.value)} /></label><label className="field"><span>{c.email}</span><Input type="email" value={data.email} readOnly autoComplete="email" /></label><div className="field"><span>{locale === 'en' ? 'WhatsApp number (optional)' : 'Numéro WhatsApp (facultatif)'}</span><p className="profile-note">{whatsappWhy(locale === 'en')}</p><WhatsappField en={locale === 'en'} current={data.whatsapp_number} /></div></>}
    {tab === 'security' && <><h2>{c.password}</h2><p>{c.secure}</p><Button asChild variant="outline"><Link to="/recuperation"><ShieldCheck />{c.reset}</Link></Button></>}
    {tab === 'language' && <><h2>{c.ui}</h2><div className="language-options">{(['fr', 'en'] as const).map(l => <Button type="button" disabled={busy} key={l} variant="outline" aria-pressed={locale === l} onClick={() => setLocale(l)}><LanguageFlag language={l} /><span>{l === 'fr' ? 'Français' : 'English'}</span>{locale === l && <Check />}</Button>)}</div><label className="field"><span>{c.voice}</span><select disabled={busy} className="w-full rounded-md border border-input bg-background p-3 text-foreground" value={voice} onChange={e => setVoice(e.target.value)}>{[{ id: 'fr', name: 'Français' }, { id: 'en', name: 'English' }, { id: 'es', name: 'Español' }, { id: 'de', name: 'Deutsch' }, { id: 'pt', name: 'Português' }].map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label><p>{c.voiceNote}</p></>}
    {tab === 'media' && <><LocalMediaPanel name={data.display_name || data.email} /></>}
    {tab !== 'security' && tab !== 'media' && <div className="settings-save"><Button type="submit" disabled={busy}><Save />{busy ? c.saving : c.save}</Button></div>}{notice && (failed ? <p role="alert" className="profile-error">{notice}</p> : <Notice>{notice}</Notice>)}
    </form></div></>;
}
