import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { whatsappMessage } from './email-kit'

interface Props { name?: string }

const Email = ({ name }: Props) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>Vidéo enregistrée, appel vidéo ou caméra : choisissez votre diffusion.</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>Weechat</Text>
        <Heading style={heading}>Trois façons de diffuser avec Weechat</Heading>
        <Text style={text}>{name?.trim() ? `Bonjour ${name.trim()},` : 'Bonjour,'}</Text>
        <Text style={text}>Vous êtes commerçant, formateur ou créateur de contenu ? Le logiciel Windows vous permet aussi de diffuser une vidéo préparée, votre caméra ou votre écran. Voici les différences.</Text>
        <Text style={text}><strong>1. Weechat Streaming avec une vidéo enregistrée</strong><br />Choisissez une vidéo enregistrée et diffusez-la en boucle sur votre plateforme. Vos spectateurs voient le badge « EN DIRECT », même si la vidéo a été préparée à l’avance.<br /><strong>Exemple :</strong> montrer une présentation de vos produits sans rester devant la caméra.</Text>
        <Text style={text}><strong>2. Diffusion en boucle dans les appels</strong><br />Votre vidéo préparée devient l’image de « Weechat Camera », à sélectionner dans votre appel WhatsApp, Zoom ou Teams.<br /><strong>Exemple :</strong> présenter une démonstration de produit enregistrée à un client pendant un appel.</Text>
        <Text style={text}><strong>3. Weechat Streaming avec votre caméra ou votre écran</strong><br />Diffusez ce que filme votre caméra ou ce qui apparaît sur votre écran au moment même où cela se passe.<br /><strong>Exemple :</strong> présenter vos articles en direct ou montrer une formation sur votre ordinateur.</Text>
        <Text style={text}><strong>Pour démarrer</strong><br />Ouvrez l’espace correspondant dans Weechat, choisissez votre vidéo, votre caméra ou votre écran, puis suivez le guide de configuration. Pour les réseaux sociaux, votre compte doit disposer de l’accès à la diffusion externe proposé par la plateforme.</Text>
        <Text style={text}>Votre ordinateur doit rester allumé et connecté pendant la diffusion. Utilisez uniquement des vidéos que vous avez le droit de diffuser et indiquez à votre public lorsqu’il s’agit d’un enregistrement.</Text>
        <Button href="https://t.me/weechat3" style={button}>Voir les démonstrations sur Telegram</Button>
        <Text style={text}>Besoin d’un accompagnement pour configurer votre diffusion ?</Text>
        <Link href={whatsappMessage("Bonjour Weechat, j'ai besoin d'aide.")} style={link}>Écrire à l’équipe sur WhatsApp</Link>
        <Text style={text}>À bientôt,<br />L’équipe Weechat</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Vos produits, vos vidéos, votre écran : découvrez la diffusion Weechat',
  displayName: 'Découverte de la diffusion et rediffusion',
  previewData: { name: 'Awa' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Segoe UI, Arial, sans-serif' }
const container = { maxWidth: '560px', padding: '32px 24px', margin: '0 auto' }
const brand = { color: '#070B12', fontSize: '22px', fontWeight: 700 }
const heading = { color: '#070B12', fontSize: '24px', lineHeight: '32px' }
const text = { color: '#334155', fontSize: '15px', lineHeight: '24px', margin: '20px 0' }
const link = { color: '#087cae', textDecoration: 'underline', fontSize: '15px' }
const button = { backgroundColor: '#19B5FE', color: '#070B12', borderRadius: '8px', padding: '13px 20px', fontSize: '15px', fontWeight: 700, textDecoration: 'none' }