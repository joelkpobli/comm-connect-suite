import React from 'react'
import { Button, Link, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { DOWNLOAD_URL, EmailFrame, TELEGRAM_URL, emailLocale, styles, whatsappMessage } from './email-kit'

interface Props { locale?: string; name?: string }

const COPY = {
  fr: {
    subject: 'Avez-vous réussi à installer Weechat ?',
    preview: 'Un petit coup de pouce pour faire vos premiers pas avec Weechat.',
    title: 'On vous aide à démarrer',
    intro: 'Vous avez créé votre compte Weechat il y a quelques jours. Avez-vous réussi à installer le logiciel sur votre ordinateur ? Si ce n’est pas encore fait, voici le chemin le plus simple.',
    steps: [
      ['Regardez d’abord le résultat.', 'Notre canal Telegram montre le logiciel en situation réelle : avatar pendant un appel, diffusion d’une vidéo, direct sur les réseaux.'],
      ['Installez le logiciel sur Windows.', 'La page de téléchargement vous guide étape par étape.'],
      ['Bloqué quelque part ?', 'Dites-nous simplement où vous êtes arrêté : nous vous répondons sur WhatsApp et vous guidons jusqu’au bout.'],
    ],
    telegram: 'Voir les démonstrations sur Telegram',
    download: 'Télécharger Weechat pour Windows',
    stuck: 'Je suis bloqué, aidez-moi',
    stuckMessage: "Bonjour Weechat, je n'arrive pas à démarrer. Voici où je suis bloqué : ",
    once: 'Ce message n’est envoyé qu’une seule fois.',
  },
  en: {
    subject: 'Did you manage to install Weechat?',
    preview: 'A little help to take your first steps with Weechat.',
    title: 'Let us help you get started',
    intro: 'You created your Weechat account a few days ago. Did you manage to install the software on your computer? If not yet, here is the simplest path.',
    steps: [
      ['See the result first.', 'Our Telegram channel shows the software in real situations: an avatar during a call, a video broadcast, a live on social networks.'],
      ['Install the software on Windows.', 'The download page guides you step by step.'],
      ['Stuck somewhere?', 'Just tell us where you stopped: we answer on WhatsApp and guide you all the way.'],
    ],
    telegram: 'Watch the demonstrations on Telegram',
    download: 'Download Weechat for Windows',
    stuck: 'I am stuck, help me',
    stuckMessage: 'Hello Weechat, I cannot get started. Here is where I am stuck: ',
    once: 'This message is sent only once.',
  },
} as const

const Email = ({ locale, name }: Props) => {
  const l = emailLocale(locale)
  const c = COPY[l]
  return (
    <EmailFrame locale={l} preview={c.preview} title={c.title} name={name}>
      <Text style={styles.text}>{c.intro}</Text>
      {c.steps.map(([head, body], i) => <Text key={head} style={styles.text}><strong>{i + 1}. {head}</strong><br />{body}</Text>)}
      <Button href={DOWNLOAD_URL} style={styles.button}>{c.download}</Button>
      <Text style={styles.text}><Link href={TELEGRAM_URL} style={styles.link}>{c.telegram}</Link></Text>
      <Text style={styles.text}><Link href={whatsappMessage(c.stuckMessage)} style={styles.link}>{c.stuck}</Link></Text>
      <Text style={styles.note}>{c.once}</Text>
    </EmailFrame>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => COPY[emailLocale(d['locale'])].subject,
  displayName: 'Encouragement à démarrer',
  previewData: { locale: 'fr', name: 'Awa' },
} satisfies TemplateEntry
