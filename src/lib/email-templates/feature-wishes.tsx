import React from 'react'
import { Link, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { EmailFrame, emailLocale, styles, whatsappMessage } from './email-kit'

interface Props { locale?: string; name?: string }

const COPY = {
  fr: {
    subject: 'Que voulez-vous voir dans les prochaines versions de Weechat ?',
    preview: 'Un clic suffit pour nous dire ce qui vous manque.',
    title: 'Que devons-nous ajouter ?',
    intro: 'Vous utilisez Weechat régulièrement, et c’est vous qui savez le mieux ce qui manque. Si vous pouviez ajouter une seule chose au logiciel, ce serait laquelle ?',
    pick: 'Choisissez d’un clic :',
    choices: ['Plus d’avatars', 'De nouveaux décors', 'Une voix et une traduction encore meilleures', 'Plus d’options pour mes directs'],
    other: 'J’ai une autre idée',
    wish: (choice: string) => `Bonjour Weechat, pour les prochaines versions j'aimerais : ${choice}. Précision : `,
    otherMessage: "Bonjour Weechat, pour les prochaines versions j'aimerais proposer : ",
    after: 'Votre choix s’ouvre dans WhatsApp, déjà écrit : il ne reste qu’à l’envoyer. Ajoutez un détail si vous le souhaitez, ce n’est pas obligatoire.',
    rhythm: 'Nous vous posons cette question au plus une fois tous les trois mois.',
  },
  en: {
    subject: 'What would you like to see in the next Weechat releases?',
    preview: 'One click is enough to tell us what you are missing.',
    title: 'What should we add?',
    intro: 'You use Weechat regularly, and you know best what is missing. If you could add just one thing to the software, what would it be?',
    pick: 'Choose with one click:',
    choices: ['More avatars', 'New settings and backgrounds', 'Even better voice and translation', 'More options for my lives'],
    other: 'I have another idea',
    wish: (choice: string) => `Hello Weechat, for the next releases I would like: ${choice}. Details: `,
    otherMessage: 'Hello Weechat, for the next releases I would like to suggest: ',
    after: 'Your choice opens in WhatsApp, already written: you only have to send it. Add a detail if you wish, it is not required.',
    rhythm: 'We ask this question at most once every three months.',
  },
} as const

const Email = ({ locale, name }: Props) => {
  const l = emailLocale(locale)
  const c = COPY[l]
  return (
    <EmailFrame locale={l} preview={c.preview} title={c.title} name={name}>
      <Text style={styles.text}>{c.intro}</Text>
      <Text style={styles.text}><strong>{c.pick}</strong></Text>
      {c.choices.map((choice) => <Link key={choice} href={whatsappMessage(c.wish(choice))} style={styles.choice}>{choice}</Link>)}
      <Link href={whatsappMessage(c.otherMessage)} style={styles.choice}>{c.other}</Link>
      <Text style={styles.text}>{c.after}</Text>
      <Text style={styles.note}>{c.rhythm}</Text>
    </EmailFrame>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => COPY[emailLocale(d['locale'])].subject,
  displayName: 'Boîte à idées',
  previewData: { locale: 'fr', name: 'Awa' },
} satisfies TemplateEntry
