import { useEffect, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDemo } from './provider';
import { checkImage } from '@/lib/weechat/persona-catalog';
import { BG_CATEGORIES, libraryAvatars, libraryBackgrounds, type BgCategory } from '@/lib/weechat/appearance-library';
import { deleteImage, listImages, saveImage, type StoredImage } from '@/lib/weechat/appearance-store';

const T = {
  fr: { avatars: 'Avatars', bgs: 'Arrière-plans', mine: 'Mes images', all: 'Tous', f: 'Femmes', m: 'Hommes',
    cats: { home: 'Résidences', office: 'Bureaux', hotel: 'Hôtels et prestige', outdoor: 'Extérieurs', other: 'Cafés et bibliothèques' } as Record<BgCategory, string>,
    add: 'Importer une image', rights: 'En important, vous certifiez détenir les droits sur l’image et l’accord de la personne représentée. Vos images restent sur cet appareil.',
    note: 'Ces avatars et décors sont déjà dans le logiciel Windows.', remove: 'Supprimer', download: 'Télécharger', avatar: 'Avatar', bg: 'Arrière-plan', empty: 'Aucune image importée.',
    errType: 'Format non accepté (JPG, PNG ou WebP).', errSize: 'Fichier trop lourd (8 Mo max).', errStore: 'Impossible d’enregistrer l’image sur cet appareil.' },
  en: { avatars: 'Avatars', bgs: 'Backgrounds', mine: 'My images', all: 'All', f: 'Women', m: 'Men',
    cats: { home: 'Homes', office: 'Offices', hotel: 'Hotels & prestige', outdoor: 'Outdoors', other: 'Cafés & libraries' } as Record<BgCategory, string>,
    add: 'Upload an image', rights: 'By uploading, you confirm you hold the rights to the image and consent of the person shown. Your images stay on this device.',
    note: 'These avatars and backgrounds are already in the Windows app.', remove: 'Delete', download: 'Download', avatar: 'Avatar', bg: 'Background', empty: 'No imported image.',
    errType: 'Format not accepted (JPG, PNG or WebP).', errSize: 'File too large (8 MB max).', errStore: 'Could not save the image on this device.' },
};
type Item = { id: string; src: string; alt: string; personal?: boolean };

export function AppearanceStudio() {
  const { locale } = useDemo(); const c = T[locale];
  const [mine, setMine] = useState<(StoredImage & { url: string })[]>([]);
  const [gender, setGender] = useState<'all' | 'f' | 'm'>('all');
  const [cat, setCat] = useState<'all' | BgCategory>('all');
  const [open, setOpen] = useState<Item | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let urls: string[] = [];
    listImages().then(list => { const m = list.sort((a, b) => b.created - a.created).map(i => ({ ...i, url: URL.createObjectURL(i.blob) })); urls = m.map(x => x.url); setMine(m); }).catch(() => {});
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, []);

  async function onImport(file: File | undefined) {
    setErr(''); if (!file) return; const v = checkImage(file); if (v !== 'ok') { setErr(v === 'type' ? c.errType : c.errSize); return; }
    const img: StoredImage = { id: `mine-avatar-${Date.now()}`, kind: 'avatar', name: file.name.slice(0, 80), blob: file, created: Date.now() };
    try { await saveImage(img); } catch { setErr(c.errStore); return; }
    setMine(m => [{ ...img, url: URL.createObjectURL(file) }, ...m]);
  }
  async function onRemove(id: string) {
    await deleteImage(id).catch(() => {});
    setMine(m => { const x = m.find(i => i.id === id); if (x) URL.revokeObjectURL(x.url); return m.filter(i => i.id !== id); });
    setOpen(null);
  }

  const grid = (items: Item[]) => <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{items.map(i => <li key={i.id}>
    <button type="button" onClick={() => setOpen(i)} className="block w-full overflow-hidden rounded-lg border border-border bg-secondary p-0 hover:border-primary"><img src={i.src} alt={i.alt} loading="lazy" decoding="async" width={480} height={270} className="aspect-video w-full object-cover" /></button></li>)}</ul>;
  const chips = <T,>(values: readonly T[], value: T, label: (v: T) => string, pick: (v: T) => void) => <div className="flex flex-wrap gap-2">{values.map(v => <Button key={String(v)} size="sm" variant={value === v ? 'default' : 'outline'} aria-pressed={value === v} onClick={() => pick(v)}>{label(v)}</Button>)}</div>;

  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">{c.note}</p>
    <Tabs defaultValue="avatars">
      <TabsList className="grid w-full max-w-md grid-cols-3"><TabsTrigger value="avatars">{c.avatars}</TabsTrigger><TabsTrigger value="bgs">{c.bgs}</TabsTrigger><TabsTrigger value="mine">{c.mine}</TabsTrigger></TabsList>
      <TabsContent value="avatars" className="space-y-3 pt-3">
        {chips(['all', 'f', 'm'] as const, gender, v => c[v], setGender)}
        {grid(libraryAvatars.filter(a => gender === 'all' || a.g === gender).map(a => ({ id: a.id, src: a.src, alt: `${c.avatar} · ${a.g === 'f' ? c.f : c.m}` })))}
      </TabsContent>
      <TabsContent value="bgs" className="space-y-3 pt-3">
        {chips(['all', ...BG_CATEGORIES] as const, cat, v => v === 'all' ? c.all : c.cats[v], setCat)}
        {grid(libraryBackgrounds.filter(b => cat === 'all' || b.cat === cat).map(b => ({ id: b.id, src: b.src, alt: `${c.bg} · ${c.cats[b.cat]}` })))}
      </TabsContent>
      <TabsContent value="mine" className="space-y-3 pt-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-secondary focus-within:ring-2 focus-within:ring-ring"><Upload size={16} />{c.add}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { void onImport(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <p className="text-sm text-muted-foreground">{c.rights}</p>
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        {mine.length ? grid(mine.map(i => ({ id: i.id, src: i.url, alt: i.name, personal: true }))) : <p className="text-sm text-muted-foreground">{c.empty}</p>}
      </TabsContent>
    </Tabs>
    <Dialog open={open !== null} onOpenChange={v => { if (!v) setOpen(null); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader><DialogTitle>{open?.alt}</DialogTitle></DialogHeader>
        {open && <><img src={open.src} alt={open.alt} className="max-h-[65vh] w-full rounded-lg object-contain" />
          <div className="flex flex-wrap gap-2"><Button asChild><a href={open.src} download target="_blank" rel="noreferrer"><Download />{c.download}</a></Button>{open.personal && <Button variant="outline" onClick={() => void onRemove(open.id)}><Trash2 />{c.remove}</Button>}</div></>}
      </DialogContent>
    </Dialog>
  </div>;
}
