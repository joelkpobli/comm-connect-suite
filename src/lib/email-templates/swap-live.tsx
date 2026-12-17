import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { whatsappMessage } from './email-kit'

interface Props { name?: string }

const Email = ({ name }: Props) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>Deux modes pour vos appels : découvrez lequel vous convient.</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>Weechat</Text>
        <Heading style={heading}>Réussir vos appels avec le Swap Live</Heading>
        <Text style={text}>{name?.trim() ? `Bonjour ${name.trim()},` : 'Bonjour,'}</Text>
        <Text style={text}>Vous avez créé votre compte Weechat. Voici comment utiliser le Swap Live dans le logiciel Windows, selon vos besoins.</Text>
        <Text style={text}><strong>1. Swap Live Visuel</strong><br />Votre avatar suit vos gestes, vos sourires et vos mouvements de tête pendant l’appel.<br /><strong>Exemple :</strong> présenter votre activité dans un appel vidéo avec une autre apparence, sans montrer votre vraie pièce.</Text>
        <Text style={text}><strong>2. Swap Live Voix &amp; Traduction</strong><br />En plus de l’avatar, votre parole est traduite dans la langue choisie. Les propos de votre interlocuteur peuvent apparaître sous forme de sous-titres traduits.<br /><strong>Exemple :</strong> parler français avec un client anglophone et mieux comprendre ses réponses.</Text>
        <Text style={text}><strong>Avant de démarrer</strong><br />Placez votre caméra à hauteur du visage, éclairez-vous de face, restez bien dans le cadre et faites des gestes détendus. Consultez les conseils visibles dans le logiciel avant de lancer l’appel.</Text>
        <Text style={text}><strong>Pour l’utiliser dans votre appel</strong><br />Choisissez votre avatar et votre mode dans Weechat, puis sélectionnez « Weechat Camera » dans les réglages vidéo de WhatsApp, Zoom ou Teams sur votre ordinateur. Pour le mode voix, suivez aussi les réglages audio du logiciel.</Text>
        <Button href="https://t.me/weechat3" style={button}>Voir les démonstrations sur Telegram</Button>
        <Text style={text}>Besoin d’aide pour installer le logiciel ou configurer votre appel ?</Text>
        <Link href={whatsappMessage("Bonjour Weechat, j'ai besoin d'aide.")} style={link}>Écrire à l’équipe sur WhatsApp</Link>
        <Text style={text}>À bientôt,<br />L’équipe Weechat</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Comment réussir vos appels avec le Swap Live',
  displayName: 'Découverte du Swap Live',
  previewData: { name: 'Awa' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Segoe UI, Arial, sans-serif' }
const container = { maxWidth: '560px', padding: '32px 24px', margin: '0 auto' }
const brand = { color: '#070B12', fontSize: '22px', fontWeight: 700 }
const heading = { color: '#070B12', fontSize: '24px', lineHeight: '32px' }
const text = { color: '#334155', fontSize: '15px', lineHeight: '24px', margin: '20px 0' }
const link = { color: '#087cae', textDecoration: 'underline', fontSize: '15px' }
const button = { backgroundColor: '#19B5FE', color: '#070B12', borderRadius: '8px', padding: '13px 20px', fontSize: '15px', fontWeight: 700, textDecoration: 'none' }