import { Link } from '@tanstack/react-router';
import { Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageTitle } from './shared';
import { useDemo } from './provider';
import { AI_TASK_PRICES, CHARACTER_SWAP_MAX_SECONDS } from '@/lib/weechat/ai-pricing';
import { TalkingPhoto } from './talking-photo';

export function SwapPhotoPage() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  return <><PageTitle title={fr ? 'Photo parlante' : 'Talking photo'} subtitle={fr ? `Une photo parle avec votre voix ou votre texte · ${AI_TASK_PRICES.talkingPhotoPerSecond} points par seconde.` : `A photo speaks with your voice or your text · ${AI_TASK_PRICES.talkingPhotoPerSecond} points per second.`} />
    <TalkingPhoto />
    <aside className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-5">
      <p className="flex min-w-0 items-start gap-3 text-sm"><Monitor size={20} className="shrink-0 text-primary" />{fr ? `La transformation vidéo (${CHARACTER_SWAP_MAX_SECONDS} s max, ${AI_TASK_PRICES.characterSwapPerSecond} points par seconde) se fait dans le logiciel Windows.` : `Video transformation (${CHARACTER_SWAP_MAX_SECONDS} s max, ${AI_TASK_PRICES.characterSwapPerSecond} points per second) is done in the Windows app.`}</p>
      <Button asChild variant="outline"><Link to="/telecharger">{fr ? 'Télécharger le logiciel' : 'Download the app'}</Link></Button>
    </aside></>;
}
