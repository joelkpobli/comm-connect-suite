import React from 'react'
import { Link, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { EmailFrame, emailLocale, styles, whatsappMessage } from './email-kit'
import { TOPIC_LABELS, ratingTopic, ratingUrl } from '../weechat/feedback'

interface Props { locale?: string; name?: string; topic?: string }

export const STAR_RATINGS = [1, 2, 3, 4, 5] as const

const COPY = {
  fr: {
    subject: (feature: string) => `Votre avis sur ${feature} en un clic`,
    preview: 'Une seule question, un seul clic : quelle note nous donnez-vous ?',
    title: 'Votre avis compte',
    intro: (feature: string) => <>Vous avez utilisé <strong>{feature}</strong>. Quelle note lui donnez-vous ? Cliquez simplement sur une étoile.</>,
    scale: '1 = pas satisfait · 5 = très satisfait',
    after: 'Un clic ouvre une page avec votre note déjà choisie. Vous pouvez y ajouter quelques mots pour nous dire ce qui vous a plu ou ce qui doit être amélioré.',
    free: 'Je préfère donner mon avis sur WhatsApp',
    freeMessage: (feature: string) => `Bonjour Weechat, voici mon avis sur ${feature} : `,
    once: 'Nous ne vous demanderons cet avis qu’une seule fois.',
  },
  en: {
    subject: (feature: string) => `Your opinion on ${feature} in one click`,
    preview: 'One question, one click: how would you rate us?',
    title: 'Your opinion matters',
    intro: (feature: string) => <>You have used <strong>{feature}</strong>. How would you rate it? Just click a star.</>,
    scale: '1 = not satisfied · 5 = very satisfied',
    after: 'One click opens a page with your rating already selected. You can add a few words there to tell us what you liked or what should be improved.',
    free: 'I would rather give my opinion on WhatsApp',
    freeMessage: (feature: string) => `Hello Weechat, here is my opinion on ${feature}: `,
    once: 'We will ask for this opinion only once.',
  },
} as const

const Email = ({ locale, name, topic }: Props) => {
  const l = emailLocale(locale)
  const c = COPY[l]
  const key = ratingTopic(topic)
  const what = TOPIC_LABELS[key][l]
  return (
    <EmailFrame locale={l} preview={c.preview} title={c.title} name={name}>
      <Text style={styles.text}>{c.intro(what)}</Text>
      <Section style={{ textAlign: 'center', margin: '8px 0' }}>
        {STAR_RATINGS.map((n) => (
          <Link key={n} href={ratingUrl(key, n, l)} style={star}>{'★'.repeat(n)}<br /><span style={starLabel}>{n}/5</span></Link>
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
  subject: (d: Record<string, any>) => { const l = emailLocale(d['locale']); return COPY[l].subject(TOPIC_LABELS[ratingTopic(d['topic'])][l]) },
  displayName: 'Demande d’avis avec étoiles',
  previewData: { locale: 'fr', name: 'Awa', topic: 'swap-live' },
} satisfies TemplateEntry

const star = { display: 'block', border: '1px solid #f1c40f', backgroundColor: '#fffbeb', borderRadius: '8px', padding: '10px 12px', margin: '8px auto', maxWidth: '260px', color: '#b7791f', fontSize: '22px', lineHeight: '26px', textDecoration: 'none', textAlign: 'center' as const }
const starLabel = { color: '#334155', fontSize: '13px', fontWeight: 600 }
