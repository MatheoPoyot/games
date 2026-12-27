/** Light registry: everything the lobby needs without loading game logic or content. */
export type OptSpec =
  | { key: string; label: string; type: 'choice'; choices: { value: string | number; label: string }[]; default: string | number }
  | { key: string; label: string; type: 'toggle'; default: boolean; hint?: string }
  | { key: string; label: string; type: 'multi'; choices: { value: string; label: string }[]; default: string[] }

export type GameMeta = {
  id: string
  name: string
  tagline: string
  color: string
  icon: string
  min: number
  max?: number
  rules: string[]
  options: OptSpec[]
  /** accepts a custom pack (one line per prompt) */
  pack?: string
  /** can appear as a round in Le Marathon */
  marathon?: boolean
}

const rounds = (values: number[], def: number, label = 'Manches'): OptSpec => ({
  key: 'rounds',
  label,
  type: 'choice',
  choices: values.map((v) => ({ value: v, label: String(v) })),
  default: def,
})
const SPICY: OptSpec = { key: 'spicy', label: 'Questions épicées', type: 'toggle', default: false, hint: 'Plus gênantes, jamais explicites' }

export const TRIVIA_CATS = [
  { value: 'culture', label: 'Culture G' },
  { value: 'histoire', label: 'Histoire' },
  { value: 'geo', label: 'Géographie' },
  { value: 'sciences', label: 'Sciences & nature' },
  { value: 'sport', label: 'Sport' },
  { value: 'ecran', label: 'Cinéma & séries' },
  { value: 'musique', label: 'Musique' },
  { value: 'pop', label: 'Jeux vidéo & pop culture' },
]

export const GAMES: GameMeta[] = [
  {
    id: 'marathon',
    name: 'Le Marathon',
    tagline: 'Laisse-toi guider : les mini-jeux s’enchaînent au hasard',
    color: '#FACC15',
    icon: 'Shuffle',
    min: 3,
    rules: [
      'L’app enchaîne des manches tirées au hasard parmi les autres jeux.',
      'Une carte annonce chaque nouveau jeu avec ses règles en une phrase.',
      'Tous les points s’additionnent dans un seul classement.',
    ],
    options: [rounds([10, 20, 30], 10, 'Nombre de manches'), SPICY],
  },
  {
    id: 'quitte',
    name: 'Quitte ou Double',
    tagline: 'Culture G : encaisse tes points ou risque tout',
    color: '#38BDF8',
    icon: 'Coins',
    min: 2,
    rules: [
      'À ton tour, choisis une catégorie et réponds au QCM.',
      'Chaque bonne réponse double ta cagnotte (1, 2, 4, 8…) et la question suivante est plus dure.',
      'Après une bonne réponse : encaisse, ou continue pour doubler.',
      'Une erreur et la cagnotte est perdue.',
    ],
    options: [
      rounds([2, 3, 4, 5], 3, 'Tours par joueur'),
      { key: 'cats', label: 'Catégories', type: 'multi', choices: TRIVIA_CATS, default: TRIVIA_CATS.map((c) => c.value) },
    ],
    marathon: true,
  },
  {
    id: 'classement',
    name: 'Classement Secret',
    tagline: 'Le juge classe ses potes selon une question secrète : devinez laquelle',
    color: '#F472B6',
    icon: 'ListOrdered',
    min: 3,
    rules: [
      'Le juge reçoit une question secrète et classe les autres joueurs.',
      'Le classement est dévoilé : chacun devine la question parmi 4 propositions.',
      'Bonne réponse : +1 pour toi et +1 pour le juge.',
    ],
    options: [rounds([4, 6, 8, 12], 6), SPICY],
    pack: 'Une question de classement par ligne, ex : « Qui survivrait le plus longtemps sur une île déserte ? »',
    marathon: true,
  },
  {
    id: 'proces',
    name: 'Le Procès',
    tagline: 'Accuse les autres… ou défends-toi',
    color: '#FB923C',
    icon: 'Gavel',
    min: 3,
    rules: [
      'Un chef d’accusation est lu : chacun vote en secret pour le coupable.',
      'Ceux qui ont voté comme la majorité gagnent +1.',
      'L’accusé a 30 secondes pour plaider sa cause.',
      'Le jury vote : acquitté, l’accusé gagne +3.',
    ],
    options: [rounds([4, 6, 8, 12], 6), SPICY],
    pack: 'Un chef d’accusation par ligne, ex : « A déjà mangé le dernier yaourt sans rien dire »',
    marathon: true,
  },
  {
    id: 'roue',
    name: 'La Roue',
    tagline: 'Crée ta roue, règle les probabilités, laisse le hasard décider',
    color: '#A3E635',
    icon: 'Disc3',
    min: 1,
    rules: [
      'Choisis une roue toute prête ou crée la tienne.',
      'Chaque case a un poids : plus il est grand, plus elle tombe souvent.',
      'En ligne, tout le monde voit la roue tourner en même temps.',
      'Enregistre tes roues pour les retrouver à la prochaine soirée.',
    ],
    options: [],
  },
  {
    id: 'pitch',
    name: 'Pitch Raté',
    tagline: 'Devine le film à partir d’un pitch très mal raconté',
    color: '#C084FC',
    icon: 'Clapperboard',
    min: 3,
    rules: [
      'Pitch écrit : l’app affiche un résumé volontairement nul, à vous de trouver le film.',
      'Pitch maison : le narrateur reçoit un titre et une contrainte, il a 60 secondes.',
      'Le premier qui trouve gagne +1 (le narrateur aussi en mode maison).',
    ],
    options: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'choice',
        choices: [
          { value: 'ecrit', label: 'Pitch écrit' },
          { value: 'maison', label: 'Pitch maison' },
          { value: 'mix', label: 'Les deux' },
        ],
        default: 'mix',
      },
      rounds([6, 10, 15], 10),
    ],
    pack: 'Pitch maison : un titre de film ou de série par ligne',
    marathon: true,
  },
  {
    id: 'jauge',
    name: 'La Jauge',
    tagline: 'Devine ce que les autres pensent vraiment de toi, de 0 à 100',
    color: '#2DD4BF',
    icon: 'Gauge',
    min: 3,
    rules: [
      'Une question sur la cible : « À quel point est-elle têtue ? »',
      'Les autres placent un curseur de 0 à 100 en secret.',
      'La cible devine la moyenne : à 5 près +3, à 15 près +2, à 25 près +1.',
    ],
    options: [rounds([4, 6, 8, 12], 6), SPICY],
    pack: 'Une question par ligne avec {joueur} pour la cible, ex : « À quel point {joueur} est rancunier·e ? »',
    marathon: true,
  },
  {
    id: 'copain',
    name: 'Qui Me Connaît ?',
    tagline: 'Des questions sur tes potes : qui les connaît vraiment ?',
    color: '#FB7185',
    icon: 'HeartHandshake',
    min: 2,
    rules: [
      'Une question sur la cible, qui écrit sa vraie réponse en secret.',
      'Les autres écrivent ce qu’ils pensent qu’elle a répondu.',
      'La cible valide les bonnes réponses : +1 chacune, et +1 pour elle si quelqu’un a trouvé.',
    ],
    options: [rounds([4, 6, 8, 12], 6), SPICY],
    pack: 'Une question par ligne avec {joueur}, ex : « Quel est le plat préféré de {joueur} ? »',
    marathon: true,
  },
  {
    id: 'compte',
    name: 'Le Bon Compte',
    tagline: 'Donne le nombre le plus proche de la bonne réponse',
    color: '#60A5FA',
    icon: 'Target',
    min: 2,
    rules: [
      'Une question dont la réponse est un nombre.',
      'Chacun propose un nombre en secret.',
      'Le plus proche gagne +2, une réponse exacte vaut +3.',
    ],
    options: [rounds([5, 8, 12, 15], 8)],
    marathon: true,
  },
  {
    id: 'miroir',
    name: 'Le Miroir',
    tagline: 'Devine combien de tes potes vont voter pour toi',
    color: '#E879F9',
    icon: 'ScanFace',
    min: 3,
    rules: [
      'Une question « Qui de nous… ? » : vote en secret pour quelqu’un (toi compris).',
      'Prédis aussi combien de votes tu vas recevoir.',
      'Prédiction exacte : +2. À un vote près : +1.',
    ],
    options: [rounds([4, 6, 8, 12], 6), SPICY],
    pack: 'Une question par ligne, ex : « Qui de nous finira millionnaire ? »',
    marathon: true,
  },
  {
    id: 'pilepoil',
    name: 'Pile Poil',
    tagline: 'Trouve le bon nombre entre 1 et 20',
    color: '#4ADE80',
    icon: 'ArrowUpDown',
    min: 2,
    rules: [
      'Plus ou moins : trouve le nombre secret, l’app te dit plus ou moins. +3 pour qui trouve, +1 au maître par essai raté.',
      'L’Échelle : chacun reçoit un nombre secret et dit un mot qui y correspond sur le thème du jour.',
      'Ensemble, rangez-vous du plus petit au plus grand. Ordre parfait : +2 pour tout le monde.',
    ],
    options: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'choice',
        choices: [
          { value: 'plusmoins', label: 'Plus ou moins' },
          { value: 'echelle', label: 'L’Échelle' },
          { value: 'mix', label: 'Les deux' },
        ],
        default: 'mix',
      },
      rounds([4, 6, 8], 6),
    ],
    pack: 'L’Échelle : un thème par ligne au format « thème ; 1 = … ; 20 = … »',
    marathon: true,
  },
  {
    id: 'telepathie',
    name: 'Télépathie',
    tagline: 'Pense comme les autres',
    color: '#818CF8',
    icon: 'Brain',
    min: 3,
    rules: [
      'Un thème s’affiche, ex : « Un fruit jaune ».',
      'Chacun écrit en secret le premier mot qui lui vient.',
      '+1 point par autre joueur qui a écrit la même chose que toi.',
    ],
    options: [rounds([5, 8, 12, 15], 8), SPICY],
    pack: 'Un thème par ligne, ex : « Un super-héros »',
    marathon: true,
  },
  {
    id: 'bombe',
    name: 'La Bombe',
    tagline: 'Dis un mot avec la syllabe et passe la bombe avant qu’elle explose',
    color: '#F87171',
    icon: 'Bomb',
    min: 2,
    rules: [
      'Une syllabe s’affiche : celui qui a la bombe dit un mot qui la contient, puis la passe au suivant.',
      'La mèche a une durée secrète : personne ne sait quand ça va exploser.',
      'En mode pro, la syllabe doit être au début, au milieu ou à la fin du mot.',
      'Quand ça explose, tous les autres gagnent +1. Le perdant rallume la mèche.',
    ],
    options: [
      {
        key: 'mode',
        label: 'Syllabe',
        type: 'choice',
        choices: [
          { value: 'facile', label: 'N’importe où' },
          { value: 'pro', label: 'Position imposée' },
          { value: 'mix', label: 'Les deux' },
        ],
        default: 'facile',
      },
      {
        key: 'meche',
        label: 'Mèche',
        type: 'choice',
        choices: [
          { value: 'courte', label: 'Courte' },
          { value: 'normale', label: 'Normale' },
          { value: 'longue', label: 'Longue' },
        ],
        default: 'normale',
      },
      rounds([5, 8, 12], 8),
    ],
    marathon: true,
  },
  {
    id: 'petitbac',
    name: 'Le Petit Bac',
    tagline: 'Une lettre, des catégories : le premier qui a tout rempli crie Stop !',
    color: '#22D3EE',
    icon: 'NotebookPen',
    min: 2,
    rules: [
      'Une lettre est tirée : trouve un mot qui commence par cette lettre pour chaque catégorie.',
      'En ligne, le premier qui a tout rempli peut crier « Stop ! » et tout le monde rend sa copie.',
      'Réponse correcte et unique : +2. Même réponse qu’un autre : +1.',
      'L’hôte peut refuser une réponse douteuse après discussion.',
    ],
    options: [
      rounds([3, 5, 8], 5),
      { key: 'ncats', label: 'Catégories par manche', type: 'choice', choices: [5, 6, 8].map((v) => ({ value: v, label: String(v) })), default: 6 },
      { key: 'time', label: 'Temps (secondes)', type: 'choice', choices: [60, 90, 120, 180].map((v) => ({ value: v, label: String(v) })), default: 90 },
      { key: 'hard', label: 'Lettres difficiles', type: 'toggle', default: false, hint: 'Ajoute K, Q, W, X, Y et Z' },
    ],
    pack: 'Une catégorie par ligne, ex : « Un personnage de Disney »',
    marathon: true,
  },
  {
    id: 'intrus',
    name: 'L’Intrus',
    tagline: 'Tout le monde a le même mot, sauf un : trouvez qui, sans trop en dire',
    color: '#94A3B8',
    icon: 'HatGlasses',
    min: 3,
    rules: [
      'Chacun découvre son mot en secret. L’intrus a un mot proche… mais il ne sait pas qu’il est l’intrus !',
      'À tour de rôle, donnez un indice sur votre mot, sans le dire. Trop précis, tu aides l’intrus ; trop vague, tu deviens suspect.',
      'Débattez, puis votez pour éliminer un joueur : son rôle est révélé, pas son mot.',
      'À partir de 5 joueurs, un sans-mot peut se glisser dans la partie : éliminé, il gagne s’il devine le mot des civils.',
      'Tous les infiltrés dehors : +2 pour chaque civil. S’il ne reste qu’un civil : +4 pour chaque infiltré encore en jeu. Mot deviné par le sans-mot : +5.',
    ],
    options: [
      rounds([1, 3, 5, 8], 3),
      {
        key: 'intrus',
        label: 'Intrus',
        type: 'choice',
        choices: [{ value: 0, label: 'Auto' }, ...[1, 2, 3].map((v) => ({ value: v, label: String(v) }))],
        default: 0,
      },
      { key: 'sansmot', label: 'Sans-mot', type: 'toggle', default: true, hint: 'Un joueur sans aucun mot, à partir de 5 joueurs' },
      {
        key: 'indices',
        label: 'Indices (en ligne)',
        type: 'choice',
        choices: [
          { value: 'oral', label: 'À l’oral' },
          { value: 'ecrit', label: 'Écrits' },
        ],
        default: 'oral',
      },
    ],
  },
  {
    id: 'loup',
    name: 'Loup-Garou',
    tagline: 'Chaque nuit, les loups dévorent un villageois : démasquez-les avant qu’il soit trop tard',
    color: '#F59E0B',
    icon: 'Moon',
    min: 4,
    max: 30,
    rules: [
      'Au début, l’hôte choisit les cartes (22 rôles) et range les joueurs dans l’ordre de la table.',
      'La nuit, chaque rôle agit en secret ; les loups doivent se mettre d’accord sur une victime.',
      'Le jour, on débat puis on vote pour éliminer un suspect. Sa carte est révélée.',
      'Le village gagne quand tous les loups sont morts, les loups quand il ne reste qu’eux.',
      'Un seul téléphone : il passe une fois de main en main pour découvrir les rôles, puis le meneur le garde.',
      'Chaque membre du camp gagnant marque +1.',
    ],
    options: [
      {
        key: 'narrateur',
        label: 'Narrateur (en ligne)',
        type: 'choice',
        choices: [
          { value: 'app', label: 'L’app' },
          { value: 'mj', label: 'L’hôte (ne joue pas)' },
        ],
        default: 'app',
      },
      {
        key: 'debat',
        label: 'Débat avant le vote',
        type: 'choice',
        choices: [
          { value: 60, label: '1 min' },
          { value: 120, label: '2 min' },
          { value: 180, label: '3 min' },
          { value: 300, label: '5 min' },
          { value: 0, label: 'Libre' },
        ],
        default: 180,
      },
      { key: 'capitaine', label: 'Capitaine', type: 'toggle', default: true, hint: 'Élu le premier jour, sa voix compte double' },
    ],
  },
]

export const META: Record<string, GameMeta> = Object.fromEntries(GAMES.map((g) => [g.id, g]))

export function defaultOpts(id: string): Record<string, any> {
  return Object.fromEntries(META[id].options.map((o) => [o.key, o.default]))
}
