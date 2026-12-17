import React from 'react'
import { Link, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { EmailFrame, emailLocale, styles, whatsappMessage } from './email-kit'

interface Props { locale?: string; name?: string; feature?: string }

export const STAR_RATINGS = [1, 2, 3, 4, 5] as const

const COPY = {
  fr: {
    subject: (feature: string) => `Votre avis sur ${feature} en un clic`,
    preview: 'Une seule question, un seul clic : quelle note nous donnez-vous ?',
    title: 'Votre avis compte',
    intro: (feature: string) => <>Vous avez utilisé <strong>{feature}</strong>. Quelle note lui donnez-vous ? Cliquez simplement sur une étoile.</>,
    scale: '1 = pas satisfait · 5 = très satisfait',
    after: 'Votre note s’ouvre dans WhatsApp, déjà écrite : il ne reste qu’à l’envoyer. Vous pouvez ajouter quelques mots pour nous dire ce qui vous a plu ou ce qui doit être amélioré.',
    free: 'Je préfère écrire mon avis librement',
    rating: (n: number, feature: string) => `Bonjour Weechat, ma note pour ${feature} : ${n}/5. Mon avis : `,
    freeMessage: (feature: string) => `Bonjour Weechat, voici mon avis sur ${feature} : `,
    once: 'Nous ne vous demanderons cet avis qu’une seule fois.',
    fallback: 'Weechat',
  },
  en: {
    subject: (feature: string) => `Your opinion on ${feature} in one click`,
    preview: 'One question, one click: how would you rate us?',
    title: 'Your opinion matters',
    intro: (feature: string) => <>You have used <strong>{feature}</strong>. How would you rate it? Just click a star.</>,
    scale: '1 = not satisfied · 5 = very satisfied',
    after: 'Your rating opens in WhatsApp, already written: you only have to send it. You can add a few words to tell us what you liked or what should be improved.',
    free: 'I would rather write my opinion freely',
    rating: (n: number, feature: string) => `Hello Weechat, my rating for ${feature}: ${n}/5. My opinion: `,
    freeMessage: (feature: string) => `Hello Weechat, here is my opinion on ${feature}: `,
    once: 'We will ask for this opinion only once.',
    fallback: 'Weechat',
  },
} as const

const Email = ({ locale, name, feature }: Props) => {
  const l = emailLocale(locale)
  const c = COPY[l]
  const what = feature?.trim() || c.fallback
  return (
    <EmailFrame locale={l} preview={c.preview} title={c.title} name={name}>
      <Text style={styles.text}>{c.intro(what)}</Text>
      <Section style={{ textAlign: 'center', margin: '8px 0' }}>
        {STAR_RATINGS.map((n) => (
          <Link key={n} href={whatsappMessage(c.rating(n, what))} style={star}>{'★'.repeat(n)}<br /><span style={starLabel}>{n}/5</span></Link>
        ))}
      </Section>
      <Text style={{ ...styles.note, textAlign: 'center' }}>{c.scale}</Text>
      <Text style={styles.text}>{c.after}</Text>
      <Text style={styles.text}><Link href={whatsappMessage(c.freeMessage(what))} style={styles.link}>{c.free}</Link></Text>
      <Text style={styles.note}>{c.once}</Text>
    </EmailFrame>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => { const c = COPY[emailLocale(d['locale'])]; return c.subject(d['feature'] ?? c.fallback) },
  displayName: 'Demande d’avis avec étoiles',
  previewData: { locale: 'fr', name: 'Awa', feature: 'Swap Live' },
} satisfies TemplateEntry

const star = { display: 'block', border: '1px solid #f1c40f', backgroundColor: '#fffbeb', borderRadius: '8px', padding: '10px 12px', margin: '8px auto', maxWidth: '260px', color: '#b7791f', fontSize: '22px', lineHeight: '26px', textDecoration: 'none', textAlign: 'center' as const }
const starLabel = { color: '#334155', fontSize: '13px', fontWeight: 600 }
