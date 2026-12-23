import { SystemBanners } from './system-banners';
import { ChannelsInvite } from './channels-invite';
import { ThemeSelect } from './theme-select';
import { ProfileAvatar } from './profile-avatar';
import { profileLabels } from '@/lib/weechat/settings-copy';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { amIFounder } from '@/lib/weechat/founder.functions';
import { Crown } from 'lucide-react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useSessionUser, displayName, initials } from '@/hooks/use-session';
import { useEffect, useState, type ReactNode } from 'react';
import { LayoutDashboard, Coins, History, Settings, Video, Sparkles, Languages, Image as ImageIcon, Users, ArrowUpRight, Menu, LogOut, PanelLeftClose, PanelLeftOpen, Globe2, ChevronRight, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Brand, LanguageSelect } from './shared';
import { useDemo } from './provider';
import { uiCopy } from '@/lib/weechat/ui-copy';
import { BalanceChips } from './credits';
import { profileQuery } from '@/lib/weechat/profile-query';
import type { CopyKey } from '@/lib/weechat/i18n';
import { WeechatAssistant } from './assistant';
import { AssistanceCard } from './assistance-card';
import { LegalFooter } from './legal-footer';
import { useReferralCapture } from '@/hooks/use-referral';
import { AFFILIATE_RATE_PCT } from '@/lib/weechat/affiliate';
import { Gift, X, Phone } from 'lucide-react';
const nav = [ { to: '/tableau-de-bord', label: 'dashboard', icon: LayoutDashboard }, { to: '/swap-live', label: 'swapLive', icon: Video }, { to: '/traduction', label: 'translation', icon: Languages }, { to: '/restyle-live', label: 'restyleLive', icon: Sparkles }, { to: '/swap-photo', label: 'swapPhoto', icon: ImageIcon }, { to: '/avatars', label: 'avatars', icon: Users }, { to: '/credits', label: 'credits', icon: Coins }, { to: '/historique', label: 'history', icon: History }, { to: '/telecharger', label: 'download', icon: Download }, { to: '/parametres', label: 'settings', icon: Settings } ] as const;
export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: s => s.location.pathname });
  const { t, locale, setLocale } = useDemo(); const tr = (text: string) => uiCopy(text, locale);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);
  const user = useSessionUser(); const navigate = useNavigate(); const queryClient = useQueryClient();
  async function signOut() { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); navigate({ to: '/connexion', replace: true }); }
  useReferralCapture(user?.id);
  const fr = locale === 'fr';
  const isApp = nav.some(n => n.to === path) || path === '/fondateur' || path === '/tableau-de-bord/affiliation';
  const { data: isFounder } = useQuery({ queryKey: ['am-i-founder', user?.id], enabled: Boolean(user), queryFn: () => amIFounder(), staleTime: 300_000 });
  const { data: profile } = useQuery({ ...profileQuery, enabled: isApp && Boolean(user) });
  useEffect(() => { if (profile) setLocale(profile.ui_locale === 'en' ? 'en' : 'fr'); }, [profile?.ui_locale]);
  const name = profile?.display_name || displayName(user);
  const avatarName = name || initials(user);
  const p = profileLabels[locale];
  return isApp ? <div className={`workspace ${collapsed ? 'sidebar-collapsed' : ''}`}><aside className={`app-sidebar ${mobile ? 'mobile-open' : ''}`}><Brand compact={collapsed} />{mobile && <Button className="mobile-toggle" variant="ghost" size="icon" aria-label={tr('Fermer le menu')} onClick={() => setMobile(false)}><PanelLeftClose /></Button>}<span className="sidebar-caption">{!collapsed && t('account')}</span><nav aria-label={tr('Navigation principale')}>{nav.map((n, i) => <div key={n.to}>{!collapsed && (i === 1 || i === 5 || i === 8) && <p className="nav-group-label">{i === 1 ? (locale === 'fr' ? 'Communication' : 'Communication') : i === 5 ? (locale === 'fr' ? 'Compte et ressources' : 'Account and resources') : (locale === 'fr' ? 'Aide et réglages' : 'Help and settings')}</p>}<Link key={n.to} to={n.to} title={t(n.label)} activeProps={{ className: 'active' }} activeOptions={{ exact: true }} onClick={() => setMobile(false)}><n.icon size={19} />{!collapsed && <span>{t(n.label)}</span>}</Link></div>)}<Link to="/tableau-de-bord/affiliation" activeProps={{ className: 'active' }} onClick={() => setMobile(false)} title={fr ? 'Espace affilié' : 'Affiliate space'}><Gift size={19} />{!collapsed && <span>{fr ? 'Espace affilié' : 'Affiliate space'}</span>}</Link>{isFounder && <Link to="/fondateur" activeProps={{ className: 'active' }} onClick={() => setMobile(false)} title="Espace Fondateur"><Crown size={19} />{!collapsed && <span>Espace Fondateur</span>}</Link>}</nav><div className="sidebar-bottom">{!collapsed && <div className="sidebar-help"><Globe2 size={24} /><strong>{tr('Le monde vous attend.')}</strong><p>{tr('Un échange, de nouvelles perspectives.')}</p><Link to="/">{tr('Découvrir Weechat')} <ArrowUpRight size={14} /></Link></div>}<Button type="button" variant="ghost" onClick={signOut} className="leave-demo"><LogOut size={18} />{!collapsed && t('logout')}</Button><div className="sidebar-profile"><ProfileAvatar name={avatarName} choice={profile?.avatar_choice ?? 'initials'} photoUrl={profile?.photoUrl ?? null} />{!collapsed && <div><strong>{name}</strong><small>{user?.email}</small></div>}</div></div></aside><div className="workspace-content"><header className="workspace-header"><div className="flex min-w-0 items-center gap-3"><Button variant="ghost" size="icon" className="desktop-toggle" aria-label={collapsed ? tr('Développer le menu') : tr('Réduire le menu')} onClick={() => setCollapsed(v => !v)}>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</Button><Button variant="ghost" size="icon" className="mobile-toggle" aria-label={tr('Ouvrir le menu')} onClick={() => setMobile(v => !v)}><Menu /></Button><span className="breadcrumb">{t('account')} <ChevronRight size={13} /> <span>{path === '/fondateur' ? 'Espace Fondateur' : t((nav.find(n => n.to === path)?.label ?? 'dashboard') as CopyKey)}</span></span></div><div className="flex items-center gap-4"><BalanceChips /><ThemeSelect /><LanguageSelect /><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="profile-trigger" aria-label={p.menu}><ProfileAvatar name={avatarName} choice={profile?.avatar_choice ?? 'initials'} photoUrl={profile?.photoUrl ?? null} small /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="profile-menu"><DropdownMenuLabel><span className="block truncate">{name}</span><small className="block truncate text-muted-foreground">{user?.email}</small></DropdownMenuLabel><DropdownMenuSeparator /><DropdownMenuItem asChild><Link to="/parametres"><Settings size={16} />{p.edit}</Link></DropdownMenuItem><DropdownMenuItem onSelect={() => { void signOut(); }}><LogOut size={16} />{t('logout')}</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></header><SystemBanners signedIn />{path !== '/fondateur' && <ChannelsInvite />}<main className="workspace-main">{children}{path !== '/fondateur' && <AssistanceCard />}</main><WeechatAssistant /><footer className="workspace-footer">Weechat <span>{locale === 'fr' ? 'Usage responsable · 18+' : 'Responsible use · 18+'}</span></footer></div></div> : <div className="public-shell"><div className="public-header-bar"><header className="public-header"><Brand /><nav className="public-links" aria-label={tr('Sections')}>
          <a className="pub-standard" href="/#features">{tr('Fonctionnalités')}</a>
          <a className="pub-standard" href="/#pricing">{tr('Tarifs')}</a>
          <Link className="pub-standard" to="/telecharger">{tr('Télécharger')}</Link>
          <Link to="/affiliation" className="pub-aff" aria-label={fr ? 'Programme d’affiliation 20 %' : 'Affiliate programme 20 %'}><Gift size={16} aria-hidden="true" /><span className="pub-label-full">{fr ? 'Programme d’affiliation' : 'Affiliate programme'}</span><span className="pub-label-short">{fr ? 'Affiliation' : 'Affiliates'}</span><b>{AFFILIATE_RATE_PCT} %</b></Link>
          <Link to="/numeros-virtuels" className="pub-vnum" aria-label={fr ? 'Obtenir un numéro virtuel' : 'Get a virtual number'}><Phone size={16} aria-hidden="true" /><span className="pub-label-full">{fr ? 'Obtenir un numéro virtuel' : 'Get a virtual number'}</span><span className="pub-label-short">{fr ? 'Numéro virtuel' : 'Virtual number'}</span></Link>
        </nav><nav className="public-actions" aria-label={fr ? 'Compte et préférences' : 'Account and preferences'}><ThemeSelect /><LanguageSelect />{user ? <Button asChild><Link to="/tableau-de-bord"><span className="pub-account-full">{t('dashboard')}</span><span className="pub-account-short">{fr ? 'Mon espace' : 'My account'}</span> <ArrowUpRight /></Link></Button> : <><Button asChild variant="ghost" className="nav-login"><Link to="/connexion">{t('login')}</Link></Button><Button asChild><Link to="/inscription">{t('signup')} <ArrowUpRight /></Link></Button></>}<Button variant="ghost" size="icon" className="pub-burger" aria-expanded={menu} aria-controls="pub-mobile-menu" aria-label={menu ? tr('Fermer le menu') : tr('Ouvrir le menu')} onClick={() => setMenu(v => !v)}>{menu ? <X /> : <Menu />}</Button></nav></header>{menu && <nav id="pub-mobile-menu" className="pub-mobile-menu" aria-label={fr ? 'Menu' : 'Menu'} onClick={() => setMenu(false)}><p>{fr ? 'Logiciel et appels' : 'Software and calls'}</p><a className="pub-menu-standard" href="/#features">{tr('Fonctionnalités')}</a><a className="pub-menu-standard" href="/#pricing">{tr('Tarifs')}</a><Link className="pub-menu-standard" to="/telecharger">{tr('Télécharger')}</Link><Link to="/gagner-argent-en-ligne">{fr ? 'Gagner de l’argent en ligne' : 'Earn money online'}</Link><p>{fr ? 'Aide' : 'Help'}</p><a href="/#how">{tr('Comment ça marche')}</a><a href="/#payment">{tr('Paiements')}</a><a href="/#faq">{tr('FAQ')}</a>{!user && <Link to="/connexion">{t('login')}</Link>}</nav>}</div><SystemBanners signedIn={Boolean(user)} /><main>{children}</main><WeechatAssistant /><footer className="public-footer"><Brand /><p>{tr('Votre voix. Votre monde.')}</p><span>{tr('© 2026 Weechat')}</span><Link to="/parametres">{t('settings')}</Link></footer><LegalFooter /></div>;
}
