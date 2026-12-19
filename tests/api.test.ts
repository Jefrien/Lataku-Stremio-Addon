import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lataku } from '../api.ts'
import app from '../addon.ts'
import { before, after } from 'node:test'
import { once } from 'node:events'

const request = globalThis.fetch
const http = app.listen(0, '127.0.0.1')
let base: string
before(async () => {
  if (!http.listening) await once(http, 'listening')
  const address = http.address()
  assert.ok(address && typeof address !== 'string')
  base = 'http://127.0.0.1:' + address.port
})
after(() => { http.close() })

async function addon(path: string) {
  const response = await request(base + path)
  assert.equal(response.status, 200)
  return response.json() as Promise<{
    metas: { id: string; name: string }[]
    meta: { id: string; name: string; videos?: { id: string; title: string }[] }
    streams: { name: string; description: string; url: string; behaviorHints: { proxyHeaders?: unknown } }[]
  }>
}

const api = lataku('https://api.test/')

test('Las selecciones del manifiesto separan idiomas y películas', async () => {
  const manifest = await (await request(base + '/manifest.json')).json()
  assert.equal(manifest.version, '1.2.0')
  for (const id of ['latino', 'castellano', 'peliculas']) {
    const type = id === 'peliculas' ? 'movie' : 'series'
    assert.ok(manifest.catalogs.some((c: { id: string }) => c.id === id))
    const { metas } = await addon('/catalog/' + type + '/' + id + '.json')
    assert.ok(metas.length > 0)
    assert.equal(new Set(metas.map(m => m.id)).size, metas.length)
    if (type === 'series') assert.ok(metas.every(m => m.name.toLowerCase().endsWith(id)))
  }
})

test('Unifica búsquedas por idioma y conserva la ruta original de T3 aunque falle T2', async t => {
  const slugs = ['spy-x-family-temporada-3', 'spy-x-family-latino', 'spy-x-family-castellano']
  const part = { videos: [{ season: 1, episode: 1, number: 8, available: true, title: 'Inicio' }] }
  const { urls, restore } = mockResponses(
    { results: slugs.map(slug => ({ slug, type: 'series' })) },
    part, new Response(null, { status: 503 }), part,
    { meta: { id: 'tt13706018', type: 'series', background: 'https://img.test/bg',
      videos: [{ season: 3, episode: 1, thumbnail: 'https://img.test/3' }] } },
    list, { servers: [] },
  )
  t.after(restore)
  const { metas } = await addon('/catalog/series/buscar/search=spy.json')
  assert.equal(metas.length, 2)
  const response = await request(base + '/meta/series/' + metas[0].id + '.json')
  const { meta } = await response.json()
  assert.equal(meta.background, 'https://img.test/bg')
  assert.deepEqual(meta.videos.map((v: {season: number}) => v.season), [1, 3])
  assert.equal(meta.videos[1].thumbnail, 'https://img.test/3')
  assert.match(response.headers.get('cache-control') ?? '', /max-age=60/)
  await addon('/stream/series/' + meta.videos[1].id + '.json')
  assert.equal(urls.at(-1)?.pathname, '/api/episodes/spy-x-family-temporada-3/8/servers')
})

test('La ficha reutiliza videos, corrige Sinopsis y permite caché', async t => {
  const { urls, restore } = mockResponses({
    name: 'Sinopsis', videos: [{ ...list.episodes[0], season: 1, title: 'Sinopsis Ep. 1' }],
  }, { meta: { id: 'tt0388629', type: 'series', year: '1999–' } })
  t.after(restore)
  const id = 'lataku:' + Buffer.from('one-piece-latino').toString('base64url')
  const response = await request(base + '/meta/series/' + id + '.json')
  assert.match(response.headers.get('cache-control') ?? '', /max-age=1800/)
  const { meta } = await response.json()
  assert.equal(meta.name, 'One Piece · Latino')
  assert.equal(meta.releaseInfo, '1999–')
  assert.equal(meta.videos[0].title, 'East Blue · Episodio 1')
  assert.equal(meta.videos[0].id, id + ':8')
  assert.equal(urls.length, 2)
})

test('Film Red se encuentra como película y no pide episodios para la ficha', async t => {
  const search = { results: [{ slug: 'one-piece-film-red-catalan', title: 'Film Red', type: 'series' }] }
  const { urls, restore } = mockResponses(search, search, { name: 'Film Red', type: 'movie' }, new Response(null, { status: 503 }))
  t.after(restore)
  assert.deepEqual((await addon('/catalog/series/buscar/search=red.json')).metas, [])
  const { metas } = await addon('/catalog/movie/buscar/search=red.json')
  const { meta } = await addon('/meta/movie/' + metas[0].id + '.json')
  assert.equal(meta.name, 'One Piece Film: Red · Catalán')
  assert.equal(meta.videos, undefined)
  assert.equal(urls.length, 4)
})

test('Recientes distingue idiomas, elimina duplicados y limita a 20', async t => {
  const episodes = Array.from({ length: 25 }, (_, i) => ({
    animeSlug: 'serie-' + i, anime: 'Serie', title: 'Serie Latino', episode: 8,
  }))
  const { urls, restore } = mockResponses({ episodes: [episodes[0], ...episodes] })
  t.after(restore)
  const { metas } = await addon('/catalog/series/recientes.json')
  assert.equal(urls[0].search, '?limit=50')
  assert.equal(new Set(metas.map(m => m.id)).size, 20)
  assert.equal(metas.length, 20)
  assert.equal(metas[0].name, 'Serie · Latino')
})

test('Los fallos totales no se presentan como contenido vacío', async t => {
  const { restore } = mockResponses(list, { servers: [] }, list, { servers: [server] },
    Response.json({ error: 'Sin servicio' }, { status: 503 }), {})
  t.after(restore)
  const path = '/stream/series/lataku:YQ:8.json'
  assert.deepEqual((await addon(path)).streams, [])
  assert.equal((await request(base + path)).status, 500)
  assert.equal((await request(base + '/healthz')).status, 502)
})

test('Un servidor que agota su tiempo se cancela sin perder el video disponible', async t => {
  const { restore } = mockResponses(list, { servers: [server, { ...server, name: 'Lento' }] },
    { url: 'https://media.test/ok' })
  t.after(restore)
  const respond = globalThis.fetch
  let calls = 0
  let cancelled = false
  globalThis.fetch = async (input, options) => {
    if (++calls < 4) return respond(input, options)
    const signal = options?.signal
    assert.ok(signal)
    return new Promise<Response>((_, reject) => {
      signal.addEventListener('abort', () => {
        cancelled = true
        reject(signal.reason)
      }, { once: true })
    })
  }
  const streams = (await addon('/stream/series/lataku:YQ:8.json')).streams
  assert.equal(cancelled, true)
  assert.deepEqual(streams.map(s => s.url), ['https://media.test/ok'])
})
function mockResponses(...responses: unknown[]) {
  const urls: URL[] = []
  const original = globalThis.fetch
  globalThis.fetch = async (input) => {
    urls.push(new URL(String(input)))
    const next = responses.shift()
    return next instanceof Response ? next : Response.json(next)
  }
  return {
    urls,
    restore: () => {
      globalThis.fetch = original
    },
  }
}
test('Búsqueda, recientes vacíos y errores HTTP', async (t) => {
  const { urls, restore } = mockResponses(
    { episodes: [] },
    { results: [] },
    Response.json({ error: 'Sin conexión' }, { status: 502 }),
  )
  t.after(restore)
  await assert.rejects(api.search('  '))
  assert.deepEqual(await api.recent(), [])
  assert.equal(urls[0].search, '?limit=20')
  assert.deepEqual(await api.search(' á & + '), [])
  assert.equal(urls[1].searchParams.get('q'), 'á & +')
  await assert.rejects(api.anime('a/b'), /Sin conexión/)
  assert.equal(urls[2].pathname, '/api/anime/a%2Fb')
})
const list = {
  episodes: [
    { number: 8, episode: 1, available: true },
    { number: 9, available: false },
  ],
}
const server = {
  name: 'Prueba',
  originalUrl: 'https://media.test/1',
  dub: true,
  dubLang: 'lat',
  parserUrl: 'http://other.test/api/parse?url64=YWJj',
}
test('Selección por number y servidor, sin seguir destinos externos', async (t) => {
  const sources = { servers: [server] }
  const { urls, restore } = mockResponses(
    list,
    list,
    { servers: [] },
    list,
    sources,
    list,
    sources,
    { url: 'https://media.test/live.m3u8', headers: { Referer: 'test' } },
  )
  t.after(restore)
  await assert.rejects(api.servers('a', 0))
  await assert.rejects(api.servers('a', 9), /no disponible/)
  assert.deepEqual(await api.servers('a', 8), [])
  assert.equal(urls[2].pathname, '/api/episodes/a/8/servers')
  const [choice] = await api.servers('a', 8)
  assert.equal(choice.audio, 'Latino')
  const result = await addon('/stream/series/lataku:YQ:8.json')
  assert.ok(result && 'streams' in result && result.streams)
  assert.deepEqual(result.streams[0].behaviorHints.proxyHeaders, {
    request: { Referer: 'test' },
  })
  assert.equal(urls.at(-1)?.origin, urls.at(-2)?.origin)
  assert.equal(urls.at(-1)?.pathname, '/api/parse')
  assert.equal(urls.at(-1)?.search, '?url64=YWJj')
})
test('Stremio conserva los streams válidos si falla un servidor', async (t) => {
  const { urls, restore } = mockResponses(
    { results: [{ type: 'series', slug: 'test', title: 'Test' }] },
    { name: 'Test' },
    list,
    list,
    { servers: [server, { ...server, parserUrl: null }] },
    Response.json(
      { error: 'No disponible', url: 'https://media.test/error' },
      { status: 422 },
    ),
    { url: 'https://media.test/ok' },
  )
  t.after(restore)
  const catalog = await addon('/catalog/series/buscar/search=test.json')
  assert.ok(catalog && 'metas' in catalog && catalog.metas)
  const details = await addon(
    '/meta/series/' + catalog.metas[0].id + '.json',
  )
  assert.ok(details && 'meta' in details && details.meta)
  assert.equal(details.meta.videos?.length, 1)
  const result = await addon(
    '/stream/series/' + details.meta.videos![0].id + '.json',
  )
  assert.ok(result && 'streams' in result && result.streams)
  assert.deepEqual(
    result.streams.map((s) => s.url),
    ['https://media.test/ok'],
  )
  assert.equal(
    urls.at(-1)?.searchParams.get('url64'),
    Buffer.from(server.originalUrl).toString('base64url'),
  )
})

test('MP4Upload tiene prioridad por nombre o dominio y conserva alternativas', async (t) => {
  const sources = {
    servers: [
      server,
      { ...server, name: 'MP4 Upload' },
      {
        ...server,
        name: 'Otro',
        originalUrl: 'https://www.mp4upload.com/embed-1.html',
      },
    ],
  }
  const { restore } = mockResponses(
    list,
    sources,
    list,
    sources,
    { url: 'https://media.test/primero' },
    { url: 'https://media.test/segundo' },
    { url: 'https://media.test/tercero' },
  )
  t.after(restore)
  assert.deepEqual(
    (await api.servers('test', 8)).map((s) => s.name),
    ['MP4 Upload', 'Otro', 'Prueba'],
  )
  const result = await addon('/stream/series/lataku:dGVzdA:8.json')
  assert.ok(result && 'streams' in result && result.streams)
  assert.deepEqual(
    result.streams.map((s) => s.name),
    ['Lataku · MP4 Upload', 'Lataku · Otro', 'Lataku · Prueba'],
  )
  assert.equal(result.streams[0].description, 'Audio · Latino')
})
