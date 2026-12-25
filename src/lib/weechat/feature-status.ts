import { BLOCK_SECONDS, SWAP_POINTS_PER_SECOND } from './usage-meter';

// Capabilities describe the checked-in execution paths, not a detected installation.
export const featureCapabilities = {
  swap: { accountLinked: false, metered: false, availableInBrowser: false },
  translation: { accountLinked: true, metered: true, bidirectionalCallValidated: false },
  photo: { engineConnected: false, metered: false },
  payment: { enabled: false },
} as const;

export const usagePolicy = { swapPointsPerSecond: SWAP_POINTS_PER_SECOND, blockSeconds: BLOCK_SECONDS };

export const featureCards = (fr: boolean) => [
  { id: 'swap', to: '/swap-live', title: 'Swap Live', status: fr ? 'Application Windows' : 'Windows app', detail: fr ? 'Votre avatar en direct dans WhatsApp, Zoom, Teams et TikTok Live : 2 points par seconde, ou 5 avec la voix traduite.' : 'Your live avatar in WhatsApp, Zoom, Teams and TikTok Live: 2 points per second, or 5 with the translated voice.', action: fr ? 'Commencer' : 'Get started' },
  { id: 'translation', to: '/traduction', title: fr ? 'Traduction en direct' : 'Live translation', status: fr ? 'Prêt à l’emploi' : 'Ready to use', detail: fr ? 'Micro → Palabra → voix traduite et sous-titres. Utilise le solde audio, pas les points vidéo.' : 'Microphone → Palabra → translated speech and subtitles. Uses the audio balance, not video points.', action: fr ? 'Ouvrir la traduction' : 'Open translation' },
  { id: 'messages', to: '/message-vocal', title: fr ? 'Message Vocal' : 'Voice message', status: fr ? 'Solde audio' : 'Audio balance', detail: fr ? 'Changez votre voix ou transformez un texte en message audio de 15 s.' : 'Change your voice or turn text into a 15 s audio message.', action: fr ? 'Créer un message' : 'Create a message' },
  { id: 'photo', to: '/swap-photo', title: fr ? 'Photo parlante' : 'Talking photo', status: fr ? 'Payée en points' : 'Paid with points', detail: fr ? 'Faites dire votre texte à une photo autorisée.' : 'Make an authorised photo say your words.', action: fr ? 'Créer' : 'Create' },
] as const;