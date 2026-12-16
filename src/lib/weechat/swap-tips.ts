// Réglages à faire avant un appel Swap Live. Mêmes conseils que l'encadré « AVANT DE DÉMARRER » du logiciel Windows.
export type SwapTip = { id: 'light' | 'camera' | 'gesture' | 'network'; title: string; text: string };

export function swapTips(fr: boolean): { tag: string; title: string; tips: SwapTip[]; foot: string } {
  return fr ? {
    tag: 'À faire avant de démarrer',
    title: '4 réglages pour un avatar naturel',
    tips: [
      { id: 'light', title: 'Éclairez votre visage', text: 'Lumière de face (lampe ou fenêtre devant vous), jamais dans votre dos.' },
      { id: 'camera', title: 'Caméra à hauteur des yeux', text: 'À environ 60 cm, visage et épaules bien visibles dans le cadre.' },
      { id: 'gesture', title: 'Bougez calmement', text: 'Des gestes posés, comme dans un appel normal : l’avatar les suit plus naturellement.' },
      { id: 'network', title: 'Connexion stable', text: 'Restez près du Wi-Fi ou branchez un câble, et coupez les téléchargements.' },
    ],
    foot: 'Chaque seconde d’appel consomme des points : faites ces réglages d’abord, démarrez ensuite.',
  } : {
    tag: 'Do this before you start',
    title: '4 settings for a natural avatar',
    tips: [
      { id: 'light', title: 'Light your face', text: 'Light from the front (a lamp or a window facing you), never from behind.' },
      { id: 'camera', title: 'Camera at eye level', text: 'About 60 cm away, with your face and shoulders clearly in frame.' },
      { id: 'gesture', title: 'Move calmly', text: 'Steady gestures, as in a normal call: the avatar follows them more naturally.' },
      { id: 'network', title: 'Stable connection', text: 'Stay close to the Wi-Fi or plug in a cable, and pause downloads.' },
    ],
    foot: 'Every second of a call uses points: make these settings first, then start.',
  };
}
