import { BLOCK_SECONDS, SWAP_POINTS_PER_SECOND } from './usage-meter';

// Capabilities describe the checked-in execution paths, not a detected installation.
export const featureCapabilities = {
  swap: { accountLinked: false, metered: false, availableInBrowser: false },
  translation: { accountLinked: true, metered: true, bidirectionalCallValidated: false },
  restyle: { aiConnected: false, metered: false, localFilters: true },
  photo: { engineConnected: false, metered: false },
  payment: { enabled: false },
} as const;

export const usagePolicy = { swapPointsPerSecond: SWAP_POINTS_PER_SECOND, blockSeconds: BLOCK_SECONDS };

export const featureCards = (fr: boolean) => [
  { id: 'swap', to: '/swap-live', title: 'Swap Live', status: fr ? 'Application Windows' : 'Windows app', detail: fr ? 'Votre avatar en direct dans WhatsApp, Zoom, Teams et TikTok Live : 2 points par seconde, ou 5 avec la voix traduite.' : 'Your live avatar in WhatsApp, Zoom, Teams and TikTok Live: 2 points per second, or 5 with the translated voice.', action: fr ? 'Commencer' : 'Get started' },
  { id: 'translation', to: '/traduction', title: fr ? 'Traduction en direct' : 'Live translation', status: fr ? 'Prêt à l’emploi' : 'Ready to use', detail: fr ? 'Micro → Palabra → voix traduite et sous-titres. Utilise le solde audio, pas les points vidéo.' : 'Microphone → Palabra → translated speech and subtitles. Uses the audio balance, not video points.', action: fr ? 'Ouvrir la traduction' : 'Open translation' },
  { id: 'restyle', to: '/restyle-live', title: 'Restyle Live', status: fr ? 'Gratuit' : 'Free', detail: fr ? 'Ajustez les couleurs et le contraste de votre webcam pour une image soignée.' : 'Adjust your webcam colours and contrast for a polished image.', action: fr ? 'Ouvrir les filtres' : 'Open filters' },
  { id: 'photo', to: '/swap-photo', title: fr ? 'Transformation vidéo' : 'Video transformation', status: fr ? 'Payée en points' : 'Paid with points', detail: fr ? 'Remplacez la personne d’une vidéo de 15 s par celle d’une photo, avec vos points.' : 'Replace the person in a 15 s video with the one in a photo, using your points.', action: fr ? 'Transformer une vidéo' : 'Transform a video' },
] as const;