import React from 'react'
import { Button, Link, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { DASHBOARD_URL, DOWNLOAD_URL, EmailFrame, TELEGRAM_URL, emailLocale, styles } from './email-kit'

interface Props { locale?: string; name?: string }

const COPY = {
  fr: {
    subject: 'Bienvenue sur Weechat — vos premières étapes',
    preview: 'Votre compte Weechat est prêt : voici comment démarrer.',
    title: 'Bienvenue sur Weechat',
    intro: 'Merci d’avoir créé votre compte. Voici les étapes pour prendre en main votre espace et le logiciel Windows.',
    demoHead: '1. Consultez les démonstrations.', demoBody: 'Les vidéos de notre canal Telegram vous montrent le fonctionnement du logiciel avant de démarrer.', demoLink: 'Voir les démonstrations sur Telegram',
    installHead: '2. Installez le logiciel sur votre ordinateur Windows.', installBody: 'La page de téléchargement contient le logiciel et les instructions d’installation.', installButton: 'Télécharger Weechat pour Windows',
    spaceHead: '3. Retrouvez votre espace personnel.', spaceBody: 'Connectez-vous avec le compte que vous venez de créer pour accéder à votre tableau de bord.', spaceLink: 'Ouvrir mon tableau de bord',
  },
  en: {
    subject: 'Welcome to Weechat — your first steps',
    preview: 'Your Weechat account is ready: here is how to get started.',
    title: 'Welcome to Weechat',
    intro: 'Thank you for creating your account. Here are the steps to get to know your workspace and the Windows software.',
    demoHead: '1. Watch the demonstrations.', demoBody: 'The videos on our Telegram channel show you how the software works before you start.', demoLink: 'Watch the demonstrations on Telegram',
    installHead: '2. Install the software on your Windows computer.', installBody: 'The download page contains the software and the installation instructions.', installButton: 'Download Weechat for Windows',
    spaceHead: '3. Find your personal workspace.', spaceBody: 'Sign in with the account you just created to open your dashboard.', spaceLink: 'Open my dashboard',
  },
} as const

const Email = ({ locale, name }: Props) => {
  const l = emailLocale(locale)
  const c = COPY[l]
  return (
    <EmailFrame locale={l} preview={c.preview} title={c.title} name={name}>
      <Text style={styles.text}>{c.intro}</Text>
      <Text style={styles.text}><strong>{c.demoHead}</strong><br />{c.demoBody}</Text>
      <Link href={TELEGRAM_URL} style={styles.link}>{c.demoLink}</Link>
      <Text style={styles.text}><strong>{c.installHead}</strong><br />{c.installBody}</Text>
      <Button href={DOWNLOAD_URL} style={styles.button}>{c.installButton}</Button>
      <Text style={styles.text}><strong>{c.spaceHead}</strong><br />{c.spaceBody}</Text>
      <Link href={DASHBOARD_URL} style={styles.link}>{c.spaceLink}</Link>
    </EmailFrame>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => COPY[emailLocale(d['locale'])].subject,
  displayName: 'Bienvenue et démarrage',
  previewData: { locale: 'fr', name: 'Awa' },
} satisfies TemplateEntry
