import React from 'react'
import type { ReactNode } from 'react'
import { Body, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components'
import { WHATSAPP_NUMBER } from '../weechat/contact'

// Shared frame for member e-mails written in both interface languages.
export type EmailLocale = 'fr' | 'en'
export const emailLocale = (value: unknown): EmailLocale => (value === 'en' ? 'en' : 'fr')

export const TELEGRAM_URL = 'https://t.me/weechat3'
export const DASHBOARD_URL = 'https://www.weechat.online/tableau-de-bord'
export const DOWNLOAD_URL = 'https://www.weechat.online/telecharger'

/** WhatsApp chat with the team, opened on a message the member only has to send. */
export const whatsappMessage = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`

const COMMON = {
  fr: { hello: 'Bonjour', help: 'Une question ? Écrivez à l’équipe sur WhatsApp', bye: 'À bientôt,', team: 'L’équipe Weechat', helpMessage: "Bonjour Weechat, j'ai besoin d'aide." },
  en: { hello: 'Hello', help: 'A question? Message the team on WhatsApp', bye: 'See you soon,', team: 'The Weechat team', helpMessage: 'Hello Weechat, I need help.' },
} as const

interface FrameProps { locale: EmailLocale; preview: string; title: string; name?: string | undefined; banner?: ReactNode; children: ReactNode }

export const EmailFrame = ({ locale, preview, title, name, banner, children }: FrameProps) => {
  const c = COMMON[locale]
  const first = name?.trim()
  return (
    <Html lang={locale} dir="ltr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={styles.main}>
        <Container style={styles.container}>
          {banner ?? <Text style={styles.brand}>Weechat</Text>}
          <Heading style={styles.heading}>{title}</Heading>
          <Text style={styles.text}>{first ? `${c.hello} ${first},` : `${c.hello},`}</Text>
          {children}
          <Text style={styles.text}><Link href={whatsappMessage(c.helpMessage)} style={styles.link}>{c.help}</Link></Text>
          <Text style={styles.text}>{c.bye}<br />{c.team}</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const styles = {
  main: { backgroundColor: '#ffffff', fontFamily: 'Inter, Segoe UI, Arial, sans-serif' },
  container: { maxWidth: '560px', padding: '32px 24px', margin: '0 auto' },
  brand: { color: '#070B12', fontSize: '22px', fontWeight: 700 },
  heading: { color: '#070B12', fontSize: '24px', lineHeight: '32px' },
  text: { color: '#334155', fontSize: '15px', lineHeight: '24px', margin: '20px 0' },
  link: { color: '#087cae', textDecoration: 'underline', fontSize: '15px' },
  button: { backgroundColor: '#19B5FE', color: '#070B12', borderRadius: '8px', padding: '13px 20px', fontSize: '15px', fontWeight: 700, textDecoration: 'none' },
  choice: { display: 'block', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 16px', margin: '10px 0', color: '#070B12', fontSize: '15px', fontWeight: 600, textDecoration: 'none' },
  note: { color: '#64748b', fontSize: '13px', lineHeight: '20px', margin: '20px 0' },
} as const
