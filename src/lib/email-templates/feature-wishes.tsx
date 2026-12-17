import React from 'react'
import { Link, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { EmailFrame, emailLocale, styles, whatsappMessage } from './email-kit'
import { IDEA_TOPICS, TOPIC_LABELS, ideaUrl } from '../weechat/feedback'

interface Props { locale?: string; name?: string }

const COPY = {
  fr: {
    subject: 'Que voulez-vous voir dans les prochaines versions de Weechat ?',
    preview: 'Un clic suffit pour nous dire ce qui vous manque.',
    title: 'Que devons-nous ajouter ?',
    intro: 'Vous utilisez Weechat régulièrement, et c’est vous qui savez le mieux ce qui manque. Si vous pouviez ajouter une seule chose au logiciel, ce serait laquelle ?',
    pick: 'Choisissez d’un clic :',
    otherMessage: "Bonjour Weechat, pour les prochaines versions j'aimerais proposer : ",
    after: 'Un clic ouvre une page avec votre choix déjà coché. Ajoutez un détail si vous le souhaitez, ce n’est pas obligatoire.',
    whatsapp: 'Je préfère vous l’écrire sur WhatsApp',
    rhythm: 'Nous vous posons cette question au plus une fois tous les trois mois.',
  },
  en: {
    subject: 'What would you like to see in the next Weechat releases?',
    preview: 'One click is enough to tell us what you are missing.',
    title: 'What should we add?',
    intro: 'You use Weechat regularly, and you know best what is missing. If you could add just one thing to the software, what would it be?',
    pick: 'Choose with one click:',
    otherMessage: 'Hello Weechat, for the next releases I would like to suggest: ',
    after: 'One click opens a page with your choice already ticked. Add a detail if you wish, it is not required.',
    whatsapp: 'I would rather write to you on WhatsApp',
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
      {IDEA_TOPICS.map((topic) => <Link key={topic} href={ideaUrl(topic, l)} style={styles.choice}>{TOPIC_LABELS[topic][l]}</Link>)}
      <Text style={styles.text}>{c.after}</Text>
      <Text style={styles.text}><Link href={whatsappMessage(c.otherMessage)} style={styles.link}>{c.whatsapp}</Link></Text>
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
