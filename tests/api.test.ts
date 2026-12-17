import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lataku } from '../api.ts'
import { addon } from '../addon.ts'

const api = lataku('https://api.test/')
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
  assert.match(choice.label, /Latino/)
  const result = await addon(api, '/stream/series/lataku:YQ:8.json')
  assert.ok(result && 'streams' in result && result.streams)
  assert.deepEqual(result.streams[0].behaviorHints.proxyHeaders, {
    request: { Referer: 'test' },
  })
  assert.equal(urls.at(-1)?.href, 'https://api.test/api/parse?url64=YWJj')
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
  const catalog = await addon(api, '/catalog/series/buscar/search=test.json')
  assert.ok(catalog && 'metas' in catalog && catalog.metas)
  const details = await addon(
    api,
    '/meta/series/' + catalog.metas[0].id + '.json',
  )
  assert.ok(details && 'meta' in details && details.meta)
  assert.equal(details.meta.videos?.length, 1)
  const result = await addon(
    api,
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
  const result = await addon(api, '/stream/series/lataku:dGVzdA:8.json')
  assert.ok(result && 'streams' in result && result.streams)
  assert.deepEqual(
    result.streams.map((s) => s.description.split(' · ')[0]),
    ['MP4 Upload', 'Otro', 'Prueba'],
  )
})
