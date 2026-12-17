import React from 'react'
import { Button, Link, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { DASHBOARD_URL, DOWNLOAD_URL, EmailFrame, TELEGRAM_URL, emailLocale, styles } from './email-kit'

interface Props { locale?: string; name?: string; packLabel?: string }

const COPY = {
  fr: {
    subject: (pack: string) => `Merci pour votre achat — ${pack}`,
    preview: 'Votre achat est disponible sur votre compte. Voici comment bien en profiter.',
    title: 'Merci pour votre confiance',
    intro: (pack: string) => <>Merci pour votre achat <strong>{pack}</strong>. Il est déjà disponible sur votre compte : vous pouvez l’utiliser dès maintenant.</>,
    stepsTitle: 'Pour bien en profiter',
    steps: [
      'Ouvrez le logiciel Weechat sur votre ordinateur Windows et connectez-vous avec ce compte.',
      'Choisissez votre avatar, puis lisez les conseils affichés avant de démarrer : bonne lumière, caméra à hauteur du visage, gestes détendus.',
      'Dans WhatsApp, Zoom ou Teams, sélectionnez « Weechat Camera » comme caméra.',
    ],
    dashboard: 'Ouvrir mon tableau de bord',
    download: 'Je n’ai pas encore installé le logiciel',
    telegram: 'Voir les démonstrations sur Telegram',
    fallback: 'Weechat',
  },
  en: {
    subject: (pack: string) => `Thank you for your purchase — ${pack}`,
    preview: 'Your purchase is available on your account. Here is how to make the most of it.',
    title: 'Thank you for your trust',
    intro: (pack: string) => <>Thank you for purchasing <strong>{pack}</strong>. It is already available on your account: you can use it right now.</>,
    stepsTitle: 'To make the most of it',
    steps: [
      'Open the Weechat software on your Windows computer and sign in with this account.',
      'Choose your avatar, then read the tips shown before you start: good lighting, camera at face height, relaxed gestures.',
      'In WhatsApp, Zoom or Teams, select “Weechat Camera” as your camera.',
    ],
    dashboard: 'Open my dashboard',
    download: 'I have not installed the software yet',
    telegram: 'Watch the demonstrations on Telegram',
    fallback: 'Weechat',
  },
} as const

const Email = ({ locale, name, packLabel }: Props) => {
  const l = emailLocale(locale)
  const c = COPY[l]
  return (
    <EmailFrame locale={l} preview={c.preview} title={c.title} name={name}>
      <Text style={styles.text}>{c.intro(packLabel?.trim() || c.fallback)}</Text>
      <Text style={styles.text}><strong>{c.stepsTitle}</strong></Text>
      {c.steps.map((step, i) => <Text key={step} style={styles.text}><strong>{i + 1}.</strong> {step}</Text>)}
      <Button href={DASHBOARD_URL} style={styles.button}>{c.dashboard}</Button>
      <Text style={styles.text}><Link href={DOWNLOAD_URL} style={styles.link}>{c.download}</Link></Text>
      <Text style={styles.text}><Link href={TELEGRAM_URL} style={styles.link}>{c.telegram}</Link></Text>
    </EmailFrame>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => { const c = COPY[emailLocale(d['locale'])]; return c.subject(d['packLabel'] ?? c.fallback) },
  displayName: 'Remerciement après achat',
  previewData: { locale: 'fr', name: 'Awa', packLabel: 'Pack Starter' },
} satisfies TemplateEntry
