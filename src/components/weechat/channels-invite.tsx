import { useEffect, useState } from 'react';
import { PlayCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from './provider';
import { TELEGRAM_CHANNEL_URL, WHATSAPP_CHANNEL_URL } from '@/lib/weechat/contact';

const KEY = 'weechat-channels-invite-hidden';

const copy = {
  fr: {
    title: 'Regardez les démonstrations vidéo de Weechat',
    text: 'Rejoignez notre chaîne WhatsApp ou notre canal Telegram, selon l’application que vous utilisez, pour voir pas à pas comment installer le logiciel et faire vos appels vidéo et vos lives avec avatar. Une seule suffit.',
    whatsapp: 'Rejoindre sur WhatsApp',
    telegram: 'Rejoindre sur Telegram',
    hide: 'Masquer ce message',
  },
  en: {
    title: 'Watch the Weechat video demonstrations',
    text: 'Join our WhatsApp channel or our Telegram channel, whichever app you use, to see step by step how to install the software and run your video calls and lives with an avatar. One is enough.',
    whatsapp: 'Join on WhatsApp',
    telegram: 'Join on Telegram',
    hide: 'Hide this message',
  },
} as const;

/** Invitation shown to every member until they close it; the choice stays on the device. */
export function ChannelsInvite() {
  const { locale } = useDemo();
  const [hidden, setHidden] = useState(true);
  useEffect(() => { setHidden(localStorage.getItem(KEY) === '1'); }, []);
  if (hidden) return null;
  const c = copy[locale === 'en' ? 'en' : 'fr'];
  return <div className="px-4 pt-3">
    <section aria-label={c.title} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-3 rounded-lg border border-primary/40 bg-primary/10 p-4 text-foreground">
      <div className="flex min-w-0 items-start gap-3">
        <PlayCircle className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <strong className="block text-base">{c.title}</strong>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.text}</p>
        </div>
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label={c.hide} className="shrink-0" onClick={() => { localStorage.setItem(KEY, '1'); setHidden(true); }}><X /></Button>
      <div className="col-span-2 flex flex-wrap gap-2">
        <Button asChild><a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noreferrer">{c.whatsapp}</a></Button>
        <Button asChild variant="outline"><a href={TELEGRAM_CHANNEL_URL} target="_blank" rel="noreferrer">{c.telegram}</a></Button>
      </div>
    </section>
  </div>;
}
