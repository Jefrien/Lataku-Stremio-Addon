import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seriesVideos } from '../seasons.ts'
import { validateSagas } from '../sagas.ts'

test('Rechaza configuraciones incompletas, desordenadas o duplicadas', () => {
  for (const starts of [[], [2], [1, 4, 2], [1, 1], [1, 2.5]]) {
    assert.throws(() => validateSagas(starts.map(start => ({ start, name: 'Saga' }))))
  }
  assert.throws(() => validateSagas([{ start: 1, name: ' ' }]))
})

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

test('One Piece Latino usa sagas sin afectar otras ediciones', () => {
  const list = episodes(1157)
  list[915].title = 'Sinopsis Ep. 916'
  const videos = seriesVideos('one-piece-latino', list)
  assert.equal(videos[915].title, 'País de Wano · Episodio 916')
  assert.deepEqual(videos.filter(v => v.episode === 1).map(v => Number(v.id.split(':').at(-1))),
    [1, 62, 136, 207, 326, 385, 517, 575, 747, 890, 1086, 1156])
  assert.equal(videos[60].episode, 61)
  assert.equal(videos[61].title, 'Arabasta · Episodio 62 · El viaje')
  assert.equal(videos[1000].season, 10)
  assert.equal(videos[1000].episode, 112)
  assert.equal(videos[1156].episode, 2)
  assert.equal(seriesVideos('one-piece-castellano', list)[61].episode, 62)
})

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
