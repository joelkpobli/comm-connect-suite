import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props { name?: string }

const Email = ({ name }: Props) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>Votre compte Weechat est prêt : voici comment démarrer.</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>Weechat</Text>
        <Heading style={heading}>Bienvenue sur Weechat</Heading>
        <Text style={text}>{name?.trim() ? `Bonjour ${name.trim()},` : 'Bonjour,'}</Text>
        <Text style={text}>Merci d’avoir créé votre compte. Voici les étapes pour prendre en main votre espace et le logiciel Windows.</Text>
        <Text style={text}><strong>1. Consultez les démonstrations.</strong><br />Les vidéos de notre canal Telegram vous montrent le fonctionnement du logiciel avant de démarrer.</Text>
        <Link href="https://t.me/weechat3" style={link}>Voir les démonstrations sur Telegram</Link>
        <Text style={text}><strong>2. Installez le logiciel sur votre ordinateur Windows.</strong><br />La page de téléchargement contient le logiciel et les instructions d’installation.</Text>
        <Button href="https://www.weechat.online/telecharger" style={button}>Télécharger Weechat pour Windows</Button>
        <Text style={text}><strong>3. Retrouvez votre espace personnel.</strong><br />Connectez-vous avec le compte que vous venez de créer pour accéder à votre tableau de bord.</Text>
        <Link href="https://www.weechat.online/tableau-de-bord" style={link}>Ouvrir mon tableau de bord</Link>
        <Text style={text}>Besoin d’aide pour l’installation ou la configuration ? Contactez-nous directement sur WhatsApp.</Text>
        <Link href="https://wa.me/2250504989523" style={link}>Écrire à l’équipe sur WhatsApp</Link>
        <Text style={text}>À bientôt,<br />L’équipe Weechat</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Bienvenue sur Weechat — vos premières étapes',
  displayName: 'Bienvenue et démarrage',
  previewData: { name: 'Awa' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Segoe UI, Arial, sans-serif' }
const container = { maxWidth: '560px', padding: '32px 24px', margin: '0 auto' }
const brand = { color: '#070B12', fontSize: '22px', fontWeight: 700 }
const heading = { color: '#070B12', fontSize: '24px', lineHeight: '32px' }
const text = { color: '#334155', fontSize: '15px', lineHeight: '24px', margin: '20px 0' }
const link = { color: '#087cae', textDecoration: 'underline', fontSize: '15px' }
const button = { backgroundColor: '#19B5FE', color: '#070B12', borderRadius: '8px', padding: '13px 20px', fontSize: '15px', fontWeight: 700, textDecoration: 'none' }