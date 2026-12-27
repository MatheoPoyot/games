import assert from 'node:assert/strict'
import { test } from 'node:test'
import bombe from '../src/shared/content/bombe.ts'
import classement from '../src/shared/content/classement.ts'
import compte from '../src/shared/content/compte.ts'
import copain from '../src/shared/content/copain.ts'
import intrus from '../src/shared/content/intrus.ts'
import jauge from '../src/shared/content/jauge.ts'
import miroir from '../src/shared/content/miroir.ts'
import petitbac from '../src/shared/content/petitbac.ts'
import { themes } from '../src/shared/content/pilepoil.ts'
import { constraints, pitches, titles } from '../src/shared/content/pitch.ts'
import proces from '../src/shared/content/proces.ts'
import quitte from '../src/shared/content/quitte.ts'
import telepathie from '../src/shared/content/telepathie.ts'
import { normalize } from '../src/shared/engine.ts'
import { TRIVIA_CATS } from '../src/shared/games/meta.ts'

function unique(name: string, list: string[], min: number) {
  const dups = list.filter((x, i) => list.indexOf(x) !== i)
  assert.deepEqual(dups, [], `${name}: doublons`)
  assert.ok(list.length >= min, `${name}: ${list.length} < ${min}`)
  assert.ok(list.every((x) => typeof x === 'string' && x.trim() === x && x.length >= 2), `${name}: entrée vide ou mal formée`)
}

test('prompt banks: volume, no duplicates', () => {
  const all = { telepathie, miroir, jauge, copain, proces, classement }
  const min = { telepathie: 240, miroir: 190, jauge: 160, copain: 200, proces: 200, classement: 200 }
  for (const [name, bank] of Object.entries(all)) unique(name, [...bank.soft, ...bank.spicy], min[name as keyof typeof min])
  for (const q of [...jauge.soft, ...jauge.spicy, ...copain.soft, ...copain.spicy]) assert.ok(q.includes('{joueur}'), q)
})

test('Quitte ou Double: 400 well-formed questions', () => {
  let n = 0
  const qs: string[] = []
  for (const { value } of TRIVIA_CATS)
    for (const lvl of [1, 2, 3] as const) {
      const list = quitte[value][lvl]
      assert.ok(list.length >= 15, `${value}/${lvl}: ${list.length}`)
      for (const q of list) {
        assert.equal(q.length, 5)
        assert.equal(new Set(q.slice(1)).size, 4, `réponses en double : ${q[0]}`)
        qs.push(q[0])
      }
      n += list.length
    }
  assert.ok(n >= 400, `${n} questions`)
  unique('quitte', qs, 400)
})

test('Le Bon Compte, Pitch, Pile Poil', () => {
  unique('compte', compte.map((f) => f.q), 200)
  assert.ok(compte.every((f) => Number.isFinite(f.a)))
  unique('pitch titles', pitches.map(([t]) => t), 140)
  unique('pitch texts', pitches.map(([, p]) => p), 140)
  unique('titles', titles, 300)
  unique('constraints', constraints, 30)
  unique('themes', themes.map((t) => t.join('|')), 100)
})

test('La Bombe and Le Petit Bac', () => {
  unique('bombe', bombe, 120)
  for (const c of bombe) assert.match(c, /^[A-Z]+:[dmf]{1,3}$/, c)
  unique('petitbac', petitbac, 40)
})

test('L’Intrus: well-formed pairs, never the same one twice (even reversed)', () => {
  for (const p of intrus) {
    const w = p.split('|')
    assert.ok(w.length === 2 && w.every((x) => x && x.trim() === x) && normalize(w[0]) !== normalize(w[1]), p)
  }
  unique('intrus', intrus.map((p) => p.split('|').map(normalize).sort().join('|')), 1200)
})
