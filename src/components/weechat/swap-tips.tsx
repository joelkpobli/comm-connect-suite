import { Hand, Lightbulb, Video, Wifi } from 'lucide-react';
import { swapTips } from '@/lib/weechat/swap-tips';

const icons = { light: Lightbulb, camera: Video, gesture: Hand, network: Wifi };

export function SwapTips({ fr }: { fr: boolean }) {
  const copy = swapTips(fr);
  return <aside className="swap-tips" aria-labelledby="swap-tips-title">
    <p className="swap-tips-tag">{copy.tag}</p>
    <h3 id="swap-tips-title">{copy.title}</h3>
    <ol>{copy.tips.map((tip, i) => { const Icon = icons[tip.id]; return <li key={tip.id}>
      <span className="swap-tips-icon" aria-hidden="true"><Icon size={20} /></span>
      <div className="min-w-0"><strong>{i + 1}. {tip.title}</strong><p>{tip.text}</p></div>
    </li>; })}</ol>
    <p className="swap-tips-foot">{copy.foot}</p>
  </aside>;
}
