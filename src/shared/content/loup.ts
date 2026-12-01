/** Loup-Garou: role cards (our own texts) and the narrator's lines. */
export type Camp = 'village' | 'loups'
export type RoleId =
  | 'loup' | 'villageois' | 'voyante' | 'sorciere' | 'chasseur' | 'cupidon' | 'petitefille'
  | 'ancien' | 'salvateur' | 'idiot' | 'bouc' | 'corbeau' | 'renard' | 'ours' | 'soeur' | 'frere'
  | 'sauvage' | 'chienloup' | 'servante' | 'comedien' | 'juge' | 'chevalier'

export type Role = {
  id: RoleId
  name: string
  emoji: string
  camp: Camp
  set: 'base' | 'avance'
  /** most copies in one game */
  max: number
  /** must be exactly this many copies when present (sisters, brothers) */
  group?: number
  text: string
}

export const ROLES: Role[] = [
  { id: 'loup', name: 'Loup-garou', emoji: '🐺', camp: 'loups', set: 'base', max: 30, text: 'Chaque nuit, la meute se met d’accord pour dévorer un villageois. Le jour, fais-toi passer pour un innocent.' },
  { id: 'villageois', name: 'Villageois', emoji: '🧑‍🌾', camp: 'village', set: 'base', max: 30, text: 'Aucun pouvoir, juste ton flair et ta voix. Démasque les loups et vote juste.' },
  { id: 'voyante', name: 'Voyante', emoji: '🔮', camp: 'village', set: 'base', max: 1, text: 'Chaque nuit, ta boule de cristal te montre la vraie carte d’un joueur.' },
  { id: 'sorciere', name: 'Sorcière', emoji: '🧪', camp: 'village', set: 'base', max: 1, text: 'Une potion pour ressusciter la victime des loups, une pour empoisonner quelqu’un. Une seule fois chacune, toi comprise.' },
  { id: 'chasseur', name: 'Chasseur', emoji: '🏹', camp: 'village', set: 'base', max: 1, text: 'Quand tu meurs, tu emportes quelqu’un avec toi d’une dernière flèche.' },
  { id: 'cupidon', name: 'Cupidon', emoji: '💘', camp: 'village', set: 'base', max: 1, text: 'La première nuit, unis deux joueurs. Si l’un meurt, l’autre meurt de chagrin. Loup et villageois amoureux gagnent seuls ensemble.' },
  { id: 'petitefille', name: 'Petite fille', emoji: '👧', camp: 'village', set: 'base', max: 1, text: 'Pendant le tour des loups, tu peux entrouvrir les yeux en vrai. Si les loups te surprennent… gare à toi.' },
  { id: 'ancien', name: 'Ancien', emoji: '👴', camp: 'village', set: 'avance', max: 1, text: 'Tu survis à la première attaque des loups. Mais si le village te tue, tous les villageois perdent leurs pouvoirs.' },
  { id: 'salvateur', name: 'Salvateur', emoji: '🛡️', camp: 'village', set: 'avance', max: 1, text: 'Chaque nuit, protège un joueur des loups (toi compris), jamais le même deux nuits de suite.' },
  { id: 'idiot', name: 'Idiot du village', emoji: '🤪', camp: 'village', set: 'avance', max: 1, text: 'Si le village vote contre toi, on te gracie en voyant ta carte : tu restes en vie mais tu ne votes plus.' },
  { id: 'bouc', name: 'Bouc émissaire', emoji: '🐐', camp: 'village', set: 'avance', max: 1, text: 'En cas d’égalité au vote, c’est toi qui meurs. En partant, tu choisis qui aura le droit de voter le lendemain.' },
  { id: 'corbeau', name: 'Corbeau', emoji: '🐦‍⬛', camp: 'village', set: 'avance', max: 1, text: 'Chaque nuit, marque un joueur : il commence le vote du lendemain avec deux voix contre lui.' },
  { id: 'renard', name: 'Renard', emoji: '🦊', camp: 'village', set: 'avance', max: 1, text: 'Chaque nuit, flaire un joueur et ses deux voisins. Pas de loup parmi eux ? Tu perds ton flair.' },
  { id: 'ours', name: 'Montreur d’ours', emoji: '🐻', camp: 'village', set: 'avance', max: 1, text: 'Chaque matin, ton ours grogne si l’un de tes voisins de table est un loup.' },
  { id: 'soeur', name: 'Sœur', emoji: '👭', camp: 'village', set: 'avance', max: 2, group: 2, text: 'Vous êtes deux sœurs et vous vous connaissez. Toujours par deux.' },
  { id: 'frere', name: 'Frère', emoji: '👬', camp: 'village', set: 'avance', max: 3, group: 3, text: 'Vous êtes trois frères et vous vous connaissez. Toujours par trois.' },
  { id: 'sauvage', name: 'Enfant sauvage', emoji: '🧒', camp: 'village', set: 'avance', max: 1, text: 'La première nuit, choisis un modèle. S’il meurt, tu deviens un loup-garou.' },
  { id: 'chienloup', name: 'Chien-loup', emoji: '🐕', camp: 'village', set: 'avance', max: 1, text: 'La première nuit, choisis ton camp : fidèle chien du village ou loup-garou.' },
  { id: 'servante', name: 'Servante dévouée', emoji: '🧹', camp: 'village', set: 'avance', max: 1, text: 'Quand le village élimine quelqu’un, tu peux prendre son rôle en secret à sa place.' },
  { id: 'comedien', name: 'Comédien', emoji: '🎭', camp: 'village', set: 'avance', max: 1, text: 'Trois rôles sont mis de côté pour toi. Chaque nuit, tu peux jouer l’un d’eux, une fois chacun.' },
  { id: 'juge', name: 'Juge bègue', emoji: '⚖️', camp: 'village', set: 'avance', max: 1, text: 'Une fois dans la partie, pendant un vote, ordonne en secret un second vote juste après.' },
  { id: 'chevalier', name: 'Chevalier à l’épée rouillée', emoji: '⚔️', camp: 'village', set: 'avance', max: 1, text: 'Si les loups te dévorent, le premier loup à ta gauche attrape le tétanos et meurt le matin suivant.' },
]
export const ROLE = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<RoleId, Role>
export const CAPTAIN = { name: 'Capitaine', emoji: '🎖️', text: 'Élu par le village : ta voix compte double. En mourant, tu désignes ton successeur.' }

/** Roles the Comédien can borrow (one night each). */
export const ACTOR_ROLES: RoleId[] = ['voyante', 'salvateur', 'renard', 'corbeau']

export type StepId = 'soeurs' | 'freres' | 'cupidon' | 'amoureux' | 'sauvage' | 'chienloup' | 'comedien' | 'salvateur' | 'voyante' | 'renard' | 'loups' | 'sorciere' | 'corbeau'

/** Night order and what the narrator says. */
export const STEPS: { id: StepId; role: RoleId | null; first?: boolean; info?: boolean; say: string }[] = [
  { id: 'soeurs', role: 'soeur', first: true, info: true, say: 'Les sœurs se réveillent et se reconnaissent.' },
  { id: 'freres', role: 'frere', first: true, info: true, say: 'Les frères se réveillent et se reconnaissent.' },
  { id: 'cupidon', role: 'cupidon', first: true, say: 'Cupidon se réveille et désigne deux amoureux.' },
  { id: 'amoureux', role: null, first: true, info: true, say: 'Les amoureux se réveillent, se regardent, et se rendorment.' },
  { id: 'sauvage', role: 'sauvage', first: true, say: 'L’enfant sauvage se réveille et choisit son modèle.' },
  { id: 'chienloup', role: 'chienloup', first: true, say: 'Le chien-loup se réveille et choisit son camp.' },
  { id: 'comedien', role: 'comedien', say: 'Le comédien se réveille et choisit un rôle pour cette nuit.' },
  { id: 'salvateur', role: 'salvateur', say: 'Le salvateur se réveille et choisit qui protéger.' },
  { id: 'voyante', role: 'voyante', say: 'La voyante se réveille et regarde la carte d’un joueur.' },
  { id: 'renard', role: 'renard', say: 'Le renard se réveille et flaire un joueur et ses voisins.' },
  { id: 'loups', role: 'loup', say: 'Les loups-garous se réveillent et choisissent leur victime.' },
  { id: 'sorciere', role: 'sorciere', say: 'La sorcière se réveille et découvre la victime. Elle peut utiliser ses potions.' },
  { id: 'corbeau', role: 'corbeau', say: 'Le corbeau se réveille et marque un joueur.' },
]

/** Wolves for n players: 1 up to 6, then about one in four and a half. */
export const wolvesFor = (n: number) => Math.max(1, Math.floor((n + 2) / 4.5))

/** A balanced composition for n players: key roles first, then a random pick of the others, villagers to fill. */
export function suggest(n: number, rand = Math.random): Partial<Record<RoleId, number>> {
  const out: Partial<Record<RoleId, number>> = { loup: wolvesFor(n) }
  let free = n - out.loup! - Math.floor(n / 5) // keep some plain villagers
  const rest = ROLES.filter((r) => !['loup', 'villageois', 'voyante', 'sorciere', 'chasseur', 'cupidon'].includes(r.id))
    .map((r) => [rand(), r] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, r]) => r)
  for (const r of [ROLE.voyante, ROLE.sorciere, ROLE.chasseur, ROLE.cupidon, ...rest]) {
    const k = r.group ?? 1
    if (k <= free) {
      out[r.id] = k
      free -= k
    }
  }
  const used = Object.values(out).reduce((a, b) => a + b, 0)
  if (n > used) out.villageois = n - used
  return out
}
