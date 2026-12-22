import { useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useDemo } from './provider';

const themes = [
  { id: 'cobalt', fr: 'Bleu Cobalt Pro', en: 'Cobalt Blue Pro' },
  { id: 'amber', fr: 'Or & Ambre', en: 'Gold & Amber' },
  { id: 'emerald', fr: 'Émeraude Studio', en: 'Emerald Studio' },
] as const;

export function ThemeSelect() {
  const { locale } = useDemo();
  const [theme, setTheme] = useState('cobalt');
  useEffect(() => {
    // The root survives navigation: preserve its palette when the shell remounts.
    const current = document.documentElement.dataset['weechatTheme'];
    if (current && themes.some(t => t.id === current)) setTheme(current);
    else document.documentElement.dataset['weechatTheme'] = 'cobalt';
  }, []);
  function choose(value: string) {
    if (!themes.some(t => t.id === value)) return;
    setTheme(value);
    document.documentElement.dataset['weechatTheme'] = value;
  }
  return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="theme-trigger" aria-label={locale === 'fr' ? 'Choisir le thème' : 'Choose theme'} title={locale === 'fr' ? 'Choisir le thème' : 'Choose theme'}><Palette size={18} /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="theme-menu"><DropdownMenuLabel>{locale === 'fr' ? 'Couleurs de l’interface' : 'Interface colors'}</DropdownMenuLabel><DropdownMenuRadioGroup value={theme} onValueChange={choose}>{themes.map(t => <DropdownMenuRadioItem value={t.id} key={t.id}><span className={`theme-swatch theme-swatch-${t.id}`} aria-hidden="true" />{t[locale]}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>;
}