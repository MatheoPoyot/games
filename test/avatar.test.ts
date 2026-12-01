import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { io } from 'socket.io-client'
import { http, photoOf, start } from '../src/server/index.ts'
import type { RoomView } from '../src/shared/types.ts'

const PORT = 3994
const url = `http://localhost:${PORT}`
// a real 1x1 PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

before(() => start(PORT))
after(() => http.close())

test('photoOf only accepts small base64 images', () => {
  assert.equal(photoOf(PNG), PNG)
  assert.equal(photoOf('data:image/svg+xml;base64,PHN2Zz4='), undefined, 'no SVG (could carry script)')
  assert.equal(photoOf('data:image/png;base64,' + 'A'.repeat(50_000)), undefined, 'too big')
  assert.equal(photoOf('https://evil.example/x.png'), undefined)
  assert.equal(photoOf(42), undefined)
})

test('a player photo is served by URL, not resent in every state', async () => {
  const a = io(url, { transports: ['websocket'] })
  let view: RoomView | null = null
  a.on('room', (v: RoomView) => (view = v))
  const { code } = await a.emitWithAck('create', { name: 'Alice', photo: PNG })
  for (let i = 0; i < 50 && !view; i++) await new Promise((r) => setTimeout(r, 20))
  const photo = view!.players[0].photo!
  assert.match(photo, new RegExp(`^/api/avatar/${code}/[\\w-]+\\?v=`))
  assert.ok(!JSON.stringify(view).includes('base64'), 'the image itself is not in the room state')

  const res = await fetch(url + photo)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('content-type'), 'image/png')
  assert.equal((await res.arrayBuffer()).byteLength, 70)

  assert.equal((await a.emitWithAck('photo', { photo: 'data:text/html;base64,PGI+' })).error, 'Photo invalide')
  assert.ok((await a.emitWithAck('photo', { photo: null })).ok)
  await new Promise((r) => setTimeout(r, 100))
  assert.equal(view!.players[0].photo, undefined, 'photo removed')
  assert.equal((await fetch(url + photo)).status, 404)
  a.close()
})
