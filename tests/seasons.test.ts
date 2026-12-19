import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seriesVideos } from '../seasons.ts'

function episodes(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1), number: i + 1, episode: i + 1, season: 1,
    title: 'El viaje', available: true,
  }))
}

test('Los bloques mantienen el número absoluto y el ID incluso con huecos', () => {
  const list = episodes(1001)
  list[0].available = false
  list[100].title = 'One Piece Ep. 101'
  const videos = seriesVideos('one-piece', list.reverse())
  assert.equal(videos.length, 1000)
  assert.deepEqual(videos.slice(98, 100).map(v => [v.season, v.episode, v.title]), [
    [1, 100, 'Episodio 100 · El viaje'], [2, 1, 'One Piece Ep. 101'],
  ])
  const last = videos.at(-1)!
  assert.deepEqual([last.season, last.episode, last.id], [11, 1, 'lataku:b25lLXBpZWNl:1001'])
})

const sagas = [{ start: 1, name: 'Origen' }, { start: 41, name: 'Mar' }]

test('Se respetan las series cortas y las temporadas reales incluso si están ocultas', () => {
  const list = episodes(100)
  assert.equal(seriesVideos('test', list)[99].title, 'El viaje')
  list.push({ ...list[0], season: 2, number: 101, available: false })
  assert.equal(seriesVideos('test', list, sagas)[99].episode, 100)
  list[100].available = true
  assert.equal(seriesVideos('test', list)[100].season, 2)
  assert.equal(seriesVideos('test', list, sagas)[100].title, 'El viaje')
})

test('Las sagas sustituyen los bloques y la última sigue abierta', () => {
  const videos = seriesVideos('test', episodes(201), sagas)
  assert.equal(videos[39].season, 1)
  assert.equal(videos[40].title, 'Mar · Episodio 41 · El viaje')
  assert.equal(videos[40].episode, 1)
  assert.deepEqual([videos[200].season, videos[200].episode], [2, 161])
})
