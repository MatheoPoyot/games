import { base, check, fail, nameOf, pick, shuffle } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import { ACTOR_ROLES, ROLE, ROLES, STEPS, suggest, type RoleId, type StepId } from '../content/loup.ts'

export type Note = { text: string; night: number; role?: RoleId; id?: PlayerId }
export type Wait = { k: 'hunter' | 'heir' | 'bouc'; who: PlayerId }
export type Night = { victim: PlayerId | null; guard: PlayerId | null; save: boolean; poison: PlayerId | null; raven: PlayerId | null; wolfVotes: Record<PlayerId, PlayerId> }
export type Winner = 'village' | 'loups' | 'amoureux' | 'personne'

export type H = {
  role: Record<PlayerId, RoleId>
  wolves: PlayerId[]
  lovers: PlayerId[]
  /** the Comédien's cards left */
  extra: RoleId[]
  borrow: RoleId | null
  potions: { life: boolean; death: boolean }
  guardLast: PlayerId | null
  model: PlayerId | null
  elderHit: boolean
  fox: boolean
  /** the village killed the Ancien: villagers lost their powers */
  lost: boolean
  judgeUsed: boolean
  judgeNow: boolean
  /** wolf who dies next morning (Chevalier) */
  tetanus: PlayerId | null
  servanteUsed: boolean
  votes: Record<PlayerId, PlayerId>
  notes: Record<PlayerId, Note[]>
  log: string[]
  n: Night
}

/** One player's entry of `private`. */
export type Mine = {
  role?: RoleId
  wolves?: PlayerId[]
  lover?: PlayerId
  kin?: PlayerId[]
  notes: Note[]
  /** app narrator: what I must do right now, with what that step needs */
  act?: StepId
  wolfVotes?: Record<PlayerId, PlayerId>
  victim?: PlayerId | null
  potions?: { life: boolean; death: boolean }
  guardLast?: PlayerId | null
  extra?: RoleId[]
  judge?: boolean
  /** Servante: the eliminated player whose role I can take */
  servante?: PlayerId
  /** dead players and the narrator see everything */
  all?: H
}

export type Phase = 'compo' | 'deal' | 'night' | 'dawn' | 'wait' | 'captain' | 'debate' | 'vote' | 'servante' | 'tiebreak' | 'verdict' | 'end'

export type S = BaseState & {
  phase: Phase
  narrator: 'app' | 'mj'
  /** narrator: a player id online, 'phone' on a single phone, null with the app narrator */
  mj: PlayerId | 'phone' | null
  counts: Partial<Record<RoleId, number>>
  /** role players in table order */
  circle: PlayerId[]
  alive: PlayerId[]
  dead: { id: PlayerId; role: RoleId }[]
  seen: PlayerId[]
  night: number
  at: StepId | null
  news: string[]
  captainOpt: boolean
  captainDone: boolean
  captain: PlayerId | null
  /** debate length in seconds (0: no limit) and its end */
  debate: number
  until: number
  voted: PlayerId[]
  ballots: Record<PlayerId, PlayerId> | null
  tally: Record<PlayerId, number> | null
  raven: PlayerId | null
  out: PlayerId | null
  idiot: PlayerId | null
  voters: PlayerId[] | null
  tied: PlayerId[]
  second: boolean
  wait: Wait[]
  then: 'day' | 'night' | 'vote'
  winner: Winner | null
  reveal: Record<PlayerId, RoleId> | null
  hidden: H
  private: Record<string, Mine>
}

const DEBATES = [60, 120, 180, 300, 0]

export const rolePlayers = (s: S) => s.players.map((p) => p.id).filter((id) => id !== s.mj)
const isAlive = (s: S, x: unknown): x is PlayerId => typeof x === 'string' && s.alive.includes(x)
const target = (s: S, x: unknown) => (check(isAlive(s, x), 'Joueur invalide'), x as PlayerId)
const nm = (s: S, id: PlayerId) => nameOf(s, id)
const mjMode = (s: S) => s.narrator === 'mj'
const mjOnly = (s: S, by: PlayerId) => check(s.mj === 'phone' || by === s.mj, 'Réservé au meneur')

function note(s: S, id: PlayerId, text: string, role?: RoleId, about?: PlayerId) {
  ;(s.hidden.notes[id] ??= []).push({ text, night: s.night, role, id: about })
}
const log = (s: S, text: string) => s.hidden.log.push(`${s.phase === 'night' ? 'Nuit' : 'Jour'} ${s.night} · ${text}`)
const who = (s: S, id: PlayerId) => `${ROLE[s.hidden.role[id]].name} (${nm(s, id)})`

/** Living neighbours at the table. */
export function neighbors(s: S, id: PlayerId): PlayerId[] {
  const c = s.circle.filter((x) => x === id || s.alive.includes(x))
  const i = c.indexOf(id)
  if (c.length <= 1) return []
  return [...new Set([c[(i - 1 + c.length) % c.length], c[(i + 1) % c.length]])].filter((x) => x !== id)
}

/** "Left" = next seat in table order. */
function wolfLeftOf(s: S, id: PlayerId): PlayerId | null {
  const i = s.circle.indexOf(id)
  for (let k = 1; k < s.circle.length; k++) {
    const x = s.circle[(i + k) % s.circle.length]
    if (s.alive.includes(x) && s.hidden.wolves.includes(x)) return x
  }
  return null
}

/** Living players who act at this night step (empty: the step is skipped). */
export function holders(s: S, id: StepId): PlayerId[] {
  const h = s.hidden
  const st = STEPS.find((x) => x.id === id)!
  if (st.first && s.night !== 1) return []
  if (st.info && !mjMode(s)) return [] // sisters, brothers and lovers already see each other on their card
  if (id === 'loups') return s.alive.filter((x) => h.wolves.includes(x))
  if (id === 'amoureux') return h.lovers.filter((x) => s.alive.includes(x))
  if (h.lost) return []
  if (id === 'renard' && !h.fox) return []
  if (id === 'sorciere' && !h.potions.life && !h.potions.death) return []
  if (id === 'comedien' && !h.extra.length) return []
  return s.alive.filter((x) => h.role[x] === st.role || (h.role[x] === 'comedien' && h.borrow === st.role))
}

function advance(s: S) {
  for (let i = s.at ? STEPS.findIndex((x) => x.id === s.at) + 1 : 0; i < STEPS.length; i++) {
    if (holders(s, STEPS[i].id).length) {
      s.at = STEPS[i].id
      return
    }
  }
  s.at = null
  dawn(s)
}

function startNight(s: S) {
  s.night++
  Object.assign(s, { phase: 'night', at: null, news: [], out: null, ballots: null, tally: null, raven: null, tied: [] })
  s.hidden.n = { victim: null, guard: null, save: false, poison: null, raven: null, wolfVotes: {} }
  s.hidden.borrow = null
  advance(s)
}

const DEATH: Record<string, string> = {
  nuit: '☠️ {n} est mort·e cette nuit.',
  chagrin: '💔 {n} meurt de chagrin.',
  hunter: '🏹 Le chasseur emporte {n}.',
  vote: '⚖️ Le village élimine {n}.',
  bouc: '🐐 Égalité : le bouc émissaire {n} est sacrifié.',
}

function kill(s: S, id: PlayerId, cause: 'loups' | 'poison' | 'tetanos' | 'chagrin' | 'hunter' | 'vote' | 'bouc') {
  const h = s.hidden
  if (!s.alive.includes(id)) return
  s.alive = s.alive.filter((x) => x !== id)
  const role = h.role[id]
  s.dead.push({ id, role })
  s.news.push(`${DEATH[cause] ?? DEATH.nuit} C’était : ${ROLE[role].emoji} ${ROLE[role].name}.`.replace('{n}', nm(s, id)))
  log(s, `${who(s, id)} meurt (${cause})`)
  if (role === 'ancien' && ['vote', 'hunter', 'poison', 'bouc'].includes(cause) && !h.lost) {
    h.lost = true
    s.news.push('👴 Le village a tué l’Ancien : les villageois perdent tous leurs pouvoirs.')
  }
  if (role === 'chasseur' && !h.lost) s.wait.push({ k: 'hunter', who: id })
  if (s.captain === id) s.wait.push({ k: 'heir', who: id })
  if (role === 'chevalier' && cause === 'loups' && !h.lost) h.tetanus = wolfLeftOf(s, id)
  if (h.model === id) {
    const kid = s.alive.find((x) => h.role[x] === 'sauvage' && !h.wolves.includes(x))
    if (kid) {
      h.wolves.push(kid)
      note(s, kid, 'Ton modèle est mort : tu es maintenant un loup-garou !', 'loup')
      log(s, `${nm(s, kid)} (enfant sauvage) devient loup-garou`)
    }
  }
  const other = h.lovers.find((x) => x !== id)
  if (other && h.lovers.includes(id)) kill(s, other, 'chagrin')
}

function dawn(s: S) {
  const h = s.hidden
  const n = h.n
  s.phase = 'dawn'
  s.news = []
  if (h.tetanus) {
    const t = h.tetanus
    h.tetanus = null
    kill(s, t, 'tetanos')
  }
  let v = n.victim
  if (v && (n.guard === v || n.save)) v = null
  if (v && h.role[v] === 'ancien' && !h.elderHit) {
    h.elderHit = true
    v = null
  }
  if (v) kill(s, v, 'loups')
  if (n.poison) kill(s, n.poison, 'poison')
  if (!s.news.length) s.news.push('🌅 Personne n’est mort cette nuit.')
  const bear = s.alive.find((x) => h.role[x] === 'ours')
  if (bear && !h.lost && neighbors(s, bear).some((x) => h.wolves.includes(x))) s.news.push('🐻 L’ours du montreur grogne !')
  s.raven = isAlive(s, n.raven) ? n.raven : null
  if (s.raven) s.news.push(`🐦‍⬛ Le corbeau a marqué ${nm(s, s.raven)} : 2 voix contre lui ou elle au vote.`)
  s.then = 'day'
}

export function winner(s: S): Winner | null {
  const h = s.hidden
  const [a, b] = h.lovers
  if (!s.alive.length) return 'personne'
  if (b && h.wolves.includes(a) !== h.wolves.includes(b) && s.alive.length === 2 && s.alive.includes(a) && s.alive.includes(b)) return 'amoureux'
  const w = s.alive.filter((x) => h.wolves.includes(x)).length
  if (!w) return 'village'
  if (w === s.alive.length) return 'loups'
  return null
}

function finish(s: S, w: Winner) {
  const h = s.hidden
  const [a, b] = h.lovers
  const mixed = b && h.wolves.includes(a) !== h.wolves.includes(b) ? h.lovers : []
  const wins = rolePlayers(s).filter((id) =>
    w === 'amoureux' ? mixed.includes(id) : w === 'loups' ? h.wolves.includes(id) && !mixed.includes(id) : w === 'village' && !h.wolves.includes(id) && !mixed.includes(id),
  )
  for (const id of wins) s.scores[id] += 1
  Object.assign(s, { phase: 'end', winner: w, reveal: { ...h.role }, wait: [] })
}

function voters(s: S) {
  const v = s.alive.filter((id) => id !== s.idiot && (!s.voters || s.voters.includes(id)))
  return v.length ? v : s.alive.filter((id) => id !== s.idiot)
}

function startVote(s: S, second = false) {
  Object.assign(s, { phase: 'vote', second, voted: [], ballots: null, tally: null, out: null, tied: [] })
  s.hidden.votes = {}
}

function startDebate(s: S) {
  s.phase = 'debate'
  s.until = s.debate ? Date.now() + s.debate * 1000 : 0
}

/** After a dawn or a verdict: pending triggers, then the game end, then what comes next. */
function proceed(s: S) {
  const w = winner(s)
  if (w) return finish(s, w)
  if (s.wait.length) {
    s.phase = 'wait'
    return
  }
  if (s.then === 'night') return startNight(s)
  if (s.then === 'vote') return startVote(s, true)
  if (s.captainOpt && !s.captainDone) {
    Object.assign(s, { phase: 'captain', voted: [] })
    s.hidden.votes = {}
    return
  }
  startDebate(s)
}

function verdict(s: S) {
  s.phase = 'verdict'
  s.then = s.hidden.judgeNow ? 'vote' : 'night'
  if (s.hidden.judgeNow) s.news.push('⚖️ Le juge bègue exige un second vote, tout de suite !')
  s.hidden.judgeNow = false
}

function eliminate(s: S, id: PlayerId) {
  const h = s.hidden
  s.out = id
  if (h.role[id] === 'idiot' && !h.lost && s.idiot !== id) {
    s.idiot = id
    s.news.push(`🤪 ${nm(s, id)} est l’idiot du village : gracié, mais il ne votera plus.`)
    return verdict(s)
  }
  const maid = s.alive.find((x) => x !== id && h.role[x] === 'servante')
  if (maid && !h.lost && !h.servanteUsed) {
    s.phase = 'servante'
    return
  }
  kill(s, id, 'vote')
  verdict(s)
}

function tie(s: S, top: PlayerId[]) {
  const h = s.hidden
  const goat = s.alive.find((x) => h.role[x] === 'bouc')
  if (goat && !h.lost) {
    kill(s, goat, 'bouc')
    s.wait.push({ k: 'bouc', who: goat })
    return verdict(s)
  }
  if (top.length && isAlive(s, s.captain)) {
    Object.assign(s, { phase: 'tiebreak', tied: top })
    return
  }
  s.news.push('🤝 Égalité : personne n’est éliminé aujourd’hui.')
  verdict(s)
}

function count(s: S) {
  const h = s.hidden
  const tally: Record<PlayerId, number> = {}
  for (const [v, t] of Object.entries(h.votes)) tally[t] = (tally[t] ?? 0) + (v === s.captain ? 2 : 1)
  if (s.raven && !s.second && s.alive.includes(s.raven)) tally[s.raven] = (tally[s.raven] ?? 0) + 2
  Object.assign(s, { ballots: { ...h.votes }, tally, voters: null })
  s.news = []
  const max = Math.max(0, ...Object.values(tally))
  const top = Object.keys(tally).filter((id) => tally[id] === max)
  if (!max) {
    s.news.push('🤷 Personne n’a voté : personne n’est éliminé.')
    return verdict(s)
  }
  if (top.length === 1) return eliminate(s, top[0])
  tie(s, top)
}

function electCaptain(s: S, id: PlayerId) {
  Object.assign(s, { captain: id, captainDone: true })
  s.news.push(`🎖️ ${nm(s, id)} est élu·e capitaine : sa voix compte double.`)
  startDebate(s)
}

function compo(s: S, a: any, by: PlayerId) {
  if (s.narrator === 'mj' && s.mj !== 'phone') s.mj = by // online: the host narrates
  const ids = rolePlayers(s)
  check(ids.length >= 4, s.mj ? 'Il faut 4 joueurs en plus du meneur' : 'Il faut au moins 4 joueurs')
  const counts: Partial<Record<RoleId, number>> = {}
  for (const r of ROLES) {
    const n = a.counts?.[r.id] ?? 0
    check(Number.isInteger(n) && n >= 0 && n <= r.max, `Nombre invalide pour ${r.name}`)
    check(!n || !r.group || n === r.group, `${r.name} : exactement ${r.group} cartes`)
    if (n) counts[r.id] = n
  }
  const total = Object.values(counts).reduce((x, y) => x + y, 0)
  check(total === ids.length, `Il faut ${ids.length} cartes, il y en a ${total}`)
  check((counts.loup ?? 0) >= 1 && counts.loup! < ids.length, 'Il faut au moins un loup et un villageois')
  const circle: unknown[] = Array.isArray(a.circle) ? a.circle : []
  check(circle.length === ids.length && ids.every((id) => circle.includes(id)), 'Range tous les joueurs autour de la table')

  const deck = shuffle(ROLES.flatMap((r) => Array<RoleId>(counts[r.id] ?? 0).fill(r.id)))
  const h = s.hidden
  ids.forEach((id, i) => (h.role[id] = deck[i]))
  h.wolves = ids.filter((id) => h.role[id] === 'loup')
  h.extra = counts.comedien ? shuffle(ACTOR_ROLES.filter((r) => !counts[r])).slice(0, 3) : []
  Object.assign(s, { counts, circle, alive: [...circle], phase: 'deal', seen: [] })
}

function nightAct(s: S, a: any, by: PlayerId) {
  const h = s.hidden
  const n = h.n
  const step = s.at!
  const hs = holders(s, step)
  let me: PlayerId
  if (mjMode(s)) {
    mjOnly(s, by)
    me = hs[0]
  } else {
    check(hs.includes(by), 'Ce n’est pas ton tour')
    me = by
  }
  const EXPECT: Record<StepId, string> = {
    soeurs: 'ok', freres: 'ok', amoureux: 'ok', cupidon: 'cupid', sauvage: 'model', chienloup: 'dog', comedien: 'borrow',
    salvateur: 'guard', voyante: 'see', renard: 'fox', loups: 'wolf', sorciere: 'witch', corbeau: 'raven',
  }
  check(a.t === EXPECT[step], 'Action invalide')
  switch (step) {
    case 'cupidon': {
      const [x, y] = [target(s, a.a), target(s, a.b)]
      check(x !== y, 'Choisis deux joueurs différents')
      h.lovers = [x, y]
      note(s, x, `💘 Tu es amoureux·se de ${nm(s, y)}. Si l’un meurt, l’autre aussi.`, undefined, y)
      note(s, y, `💘 Tu es amoureux·se de ${nm(s, x)}. Si l’un meurt, l’autre aussi.`, undefined, x)
      log(s, `Cupidon unit ${nm(s, x)} et ${nm(s, y)}`)
      break
    }
    case 'sauvage':
      h.model = target(s, a.target)
      check(h.model !== me, 'Choisis quelqu’un d’autre')
      note(s, me, `Ton modèle est ${nm(s, h.model)}.`, undefined, h.model)
      log(s, `L’enfant sauvage choisit ${nm(s, h.model)} comme modèle`)
      break
    case 'chienloup':
      if (a.wolf === true) h.wolves.push(me)
      note(s, me, a.wolf === true ? '🐺 Tu as rejoint la meute.' : '🐕 Tu restes fidèle au village.', a.wolf === true ? 'loup' : 'villageois')
      log(s, `Le chien-loup choisit ${a.wolf === true ? 'les loups' : 'le village'}`)
      break
    case 'comedien':
      if (a.role !== null) {
        check(h.extra.includes(a.role), 'Rôle indisponible')
        h.extra = h.extra.filter((r) => r !== a.role)
        h.borrow = a.role
        note(s, me, `🎭 Cette nuit, tu joues : ${ROLE[a.role as RoleId].name}.`, a.role)
        log(s, `Le comédien joue ${ROLE[a.role as RoleId].name}`)
      }
      break
    case 'salvateur': {
      const t = target(s, a.target)
      check(t !== h.guardLast, 'Pas la même personne deux nuits de suite')
      n.guard = h.guardLast = t
      log(s, `Le salvateur protège ${nm(s, t)}`)
      break
    }
    case 'voyante': {
      const t = target(s, a.target)
      check(t !== me, 'Choisis quelqu’un d’autre')
      note(s, me, `🔮 ${nm(s, t)} est ${ROLE[h.role[t]].name}.`, h.role[t], t)
      log(s, `La voyante regarde ${who(s, t)}`)
      break
    }
    case 'renard': {
      const t = target(s, a.target)
      const group = [t, ...neighbors(s, t)]
      const found = group.some((x) => h.wolves.includes(x))
      const names = group.map((x) => nm(s, x)).join(', ')
      note(s, me, found ? `🦊 Au moins un loup parmi : ${names}.` : `🦊 Aucun loup parmi : ${names}. Tu perds ton flair.`)
      if (!found) h.fox = false
      log(s, `Le renard flaire ${names} : ${found ? 'loup' : 'rien'}`)
      break
    }
    case 'loups': {
      const t = target(s, a.target)
      check(!h.wolves.includes(t), 'Choisis un villageois')
      n.wolfVotes[me] = t
      const all = hs.map((x) => n.wolfVotes[x])
      if (!mjMode(s) && !all.every((x) => x === t)) return // the pack must agree
      n.victim = t
      log(s, `Les loups attaquent ${who(s, t)}`)
      break
    }
    case 'sorciere':
      if (a.save === true) {
        check(h.potions.life && !!n.victim, 'Pas de potion de vie')
        n.save = true
        h.potions.life = false
        log(s, `La sorcière sauve ${nm(s, n.victim!)}`)
      }
      if (a.kill != null) {
        check(h.potions.death, 'Plus de potion de mort')
        n.poison = target(s, a.kill)
        h.potions.death = false
        log(s, `La sorcière empoisonne ${who(s, n.poison)}`)
      }
      break
    case 'corbeau':
      n.raven = a.target == null ? null : target(s, a.target)
      if (n.raven) log(s, `Le corbeau marque ${nm(s, n.raven)}`)
      break
  }
  advance(s)
}

function waitAct(s: S, a: any, by: PlayerId) {
  const w = s.wait[0]
  if (mjMode(s)) mjOnly(s, by)
  else check(by === w.who, 'Ce n’est pas à toi')
  if (w.k === 'hunter') {
    check(a.t === 'shoot')
    const t = target(s, a.target)
    s.wait.shift()
    kill(s, t, 'hunter')
  } else if (w.k === 'heir') {
    check(a.t === 'heir')
    s.captain = target(s, a.target)
    s.wait.shift()
    s.news.push(`🎖️ ${nm(s, s.captain)} devient capitaine.`)
  } else {
    check(a.t === 'bouc' && Array.isArray(a.voters))
    const v = (a.voters as unknown[]).filter((x): x is PlayerId => isAlive(s, x))
    check(v.length > 0, 'Choisis au moins un votant')
    s.voters = [...new Set(v)]
    s.wait.shift()
    s.news.push(`🐐 Demain, seuls ${s.voters.map((x) => nm(s, x)).join(', ')} pourront voter.`)
  }
  proceed(s)
}

function force(s: S, by: PlayerId) {
  // shortcut: a new host takes over narration (and sees everything) when the narrator left
  if (s.mj && s.mj !== 'phone' && s.mj !== by) {
    s.mj = by
    return
  }
  switch (s.phase) {
    case 'deal':
      s.seen = rolePlayers(s)
      return startNight(s)
    case 'night':
      return advance(s)
    case 'wait':
      if (s.wait.shift()?.k === 'heir') s.captain = null
      return proceed(s)
    case 'captain':
      return electCaptain(s, topOf(s.hidden.votes) ?? pick(s.alive))
    case 'vote':
      return count(s)
    case 'servante':
      kill(s, s.out!, 'vote')
      return verdict(s)
    case 'tiebreak':
      s.news.push('🤝 Égalité : personne n’est éliminé aujourd’hui.')
      return verdict(s)
  }
  fail('Rien à débloquer')
}

/** Most voted (random among ties), for the captain election. */
function topOf(votes: Record<PlayerId, PlayerId>): PlayerId | null {
  const t: Record<PlayerId, number> = {}
  for (const v of Object.values(votes)) t[v] = (t[v] ?? 0) + 1
  const max = Math.max(0, ...Object.values(t))
  const top = Object.keys(t).filter((id) => t[id] === max)
  return max ? pick(top) : null
}

/** Recomputes what each player may see. */
function sync(s: S) {
  const h = s.hidden
  const priv: Record<string, Mine> = {}
  if (s.phase !== 'compo') {
    for (const id of rolePlayers(s)) {
      const role = h.role[id]
      const m: Mine = { role, notes: h.notes[id] ?? [] }
      if (h.wolves.includes(id)) m.wolves = h.wolves
      if (h.lovers.includes(id)) m.lover = h.lovers.find((x) => x !== id)
      if (role === 'soeur' || role === 'frere') m.kin = rolePlayers(s).filter((x) => x !== id && h.role[x] === role)
      if (!s.alive.includes(id) || s.phase === 'end') m.all = h
      if (s.phase === 'night' && !mjMode(s) && s.at && holders(s, s.at).includes(id)) {
        m.act = s.at
        if (s.at === 'loups') m.wolfVotes = h.n.wolfVotes
        if (s.at === 'sorciere') Object.assign(m, { victim: h.n.victim, potions: h.potions })
        if (s.at === 'salvateur') m.guardLast = h.guardLast
        if (s.at === 'comedien') m.extra = h.extra
      }
      if (role === 'juge' && !h.judgeUsed && !h.lost && s.alive.includes(id)) m.judge = true
      if (s.phase === 'servante' && role === 'servante' && s.alive.includes(id)) m.servante = s.out!
      priv[id] = m
    }
  }
  if (s.mj) priv[s.mj] = { notes: [], all: h }
  s.private = priv
}

function act(s: S, a: any, by: PlayerId) {
  const h = s.hidden
  switch (a.t) {
    case 'next':
      if (s.phase === 'compo') return compo(s, a, by)
      if (s.phase === 'dawn' || s.phase === 'verdict') return proceed(s)
      if (s.phase === 'debate') return startVote(s)
      if (s.phase === 'end') return void (s.done = true)
      return fail('Action invalide')
    case 'timeout':
      check(s.phase === 'debate' && !!s.until && Date.now() >= s.until - 250, 'Pas encore')
      return startVote(s)
    case 'force':
      return force(s, by)
    case 'seen':
      check(s.phase === 'deal' && rolePlayers(s).includes(by) && !s.seen.includes(by))
      s.seen.push(by)
      if (s.seen.length === rolePlayers(s).length) startNight(s)
      return
  }
  switch (s.phase) {
    case 'night':
      return nightAct(s, a, by)
    case 'wait':
      return waitAct(s, a, by)
    case 'captain':
      check(a.t === 'cvote')
      if (mjMode(s)) {
        mjOnly(s, by)
        return electCaptain(s, target(s, a.target))
      }
      check(s.alive.includes(by) && !s.voted.includes(by), 'Tu as déjà voté')
      h.votes[by] = target(s, a.target)
      s.voted.push(by)
      if (s.voted.length === s.alive.length) electCaptain(s, topOf(h.votes)!)
      return
    case 'vote':
      if (a.t === 'judge') {
        if (mjMode(s)) mjOnly(s, by)
        else check(h.role[by] === 'juge' && s.alive.includes(by))
        check(!h.judgeUsed && !h.lost && !s.second, 'Plus possible')
        h.judgeUsed = h.judgeNow = true
        log(s, 'Le juge bègue demande un second vote')
        return
      }
      if (mjMode(s)) {
        check(a.t === 'eliminate')
        mjOnly(s, by)
        s.news = []
        if (a.target === 'tie') return tie(s, [])
        if (a.target == null) {
          s.news.push('🤷 Personne n’est éliminé aujourd’hui.')
          return verdict(s)
        }
        return eliminate(s, target(s, a.target))
      }
      check(a.t === 'vote')
      check(voters(s).includes(by) && !s.voted.includes(by), 'Tu ne peux pas voter')
      check(target(s, a.target) !== by, 'Pas contre toi-même')
      h.votes[by] = a.target
      s.voted.push(by)
      if (s.voted.length === voters(s).length) count(s)
      return
    case 'servante': {
      check(a.t === 'servante')
      const maid = s.alive.find((x) => x !== s.out && h.role[x] === 'servante')!
      if (mjMode(s)) mjOnly(s, by)
      else check(by === maid)
      const out = s.out!
      if (a.take === true) {
        const role = h.role[out]
        h.servanteUsed = true
        h.role[maid] = role
        h.role[out] = 'servante' // the eliminated now holds the Servante card: their own power does not trigger
        if (h.wolves.includes(out)) h.wolves = [...h.wolves.filter((x) => x !== out), maid]
        note(s, maid, `🧹 Tu as pris la place de ${nm(s, out)} : tu es maintenant ${ROLE[role].name}.`, role)
        s.news.push(`🧹 ${nm(s, maid)} était la servante dévouée : elle reprend en secret le rôle de ${nm(s, out)}.`)
        log(s, `La servante ${nm(s, maid)} devient ${ROLE[role].name}`)
      }
      kill(s, out, 'vote')
      return verdict(s)
    }
    case 'tiebreak':
      check(a.t === 'tiebreak' && s.tied.includes(a.target), 'Choisis parmi les ex æquo')
      if (mjMode(s)) mjOnly(s, by)
      else check(by === s.captain, 'Le capitaine départage')
      return eliminate(s, a.target)
  }
  fail('Action inconnue')
}

const def: GameDef<S> = {
  setup(players, opts) {
    const s = base(players, 0, 'compo') as S
    const narrator = opts.local || opts.narrateur === 'mj' ? 'mj' : 'app'
    const debate = DEBATES.includes(Number(opts.debat)) ? Number(opts.debat) : 180
    Object.assign(s, {
      narrator, mj: opts.local ? 'phone' : null, circle: players.map((p) => p.id), alive: [], dead: [], seen: [], night: 0, at: null, news: [],
      captainOpt: opts.capitaine !== false, captainDone: false, captain: null, debate, until: 0, voted: [], ballots: null, tally: null,
      raven: null, out: null, idiot: null, voters: null, tied: [], second: false, wait: [], then: 'day', winner: null, reveal: null,
    })
    s.counts = suggest(players.length - (narrator === 'mj' && !opts.local ? 1 : 0))
    s.hidden = {
      role: {}, wolves: [], lovers: [], extra: [], borrow: null, potions: { life: true, death: true }, guardLast: null, model: null,
      elderHit: false, fox: true, lost: false, judgeUsed: false, judgeNow: false, tetanus: null, servanteUsed: false, votes: {}, notes: {}, log: [],
      n: { victim: null, guard: null, save: false, poison: null, raven: null, wolfVotes: {} },
    }
    sync(s)
    return s
  },
  act(s, a, by) {
    act(s, a, by)
    sync(s)
    return s
  },
  pending(s) {
    const none = { players: [], secret: false }
    const mj = { players: s.mj && s.mj !== 'phone' ? [s.mj] : [], secret: false }
    switch (s.phase) {
      case 'deal':
        return { players: rolePlayers(s).filter((id) => !s.seen.includes(id)), secret: true }
      // Everyone alive "acts" at night and during the Servante's choice, so the waiting list never gives a role away.
      case 'night':
      case 'servante':
        return mjMode(s) ? mj : { players: s.alive, secret: true }
      case 'wait':
        return mjMode(s) ? mj : { players: [s.wait[0].who], secret: false }
      case 'captain':
        return mjMode(s) ? mj : { players: s.alive.filter((id) => !s.voted.includes(id)), secret: true }
      case 'vote':
        return mjMode(s) ? mj : { players: voters(s).filter((id) => !s.voted.includes(id)), secret: true }
      case 'tiebreak':
        return mjMode(s) ? mj : { players: [s.captain!], secret: false }
    }
    return none
  },
  alarm: (s) => (s.phase === 'debate' && s.until ? s.until : null),
}
export default def
