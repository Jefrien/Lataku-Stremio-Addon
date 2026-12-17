import sdk from 'stremio-addon-sdk'
import { addon as legacyAddon } from './addon-legacy.ts'

const { addonBuilder, getRouter } = sdk
import express from 'express'
import { lataku } from './api.ts'
import { fileURLToPath } from 'node:url'

const api = () => lataku()
const builder = new addonBuilder({
  id: 'dev.jefrien.lataku',
  version: '1.0.0',
  name: 'Lataku',
  description: 'Anime y episodios recientes con opciones de audio en español latino.',
  background: 'https://lataku-stremio-addon.vercel.app/lataku-background.png',
  resources: ['catalog', 'meta', 'stream'],
  types: ['series', 'movie'],
  idPrefixes: ['lataku:'],
  catalogs: [
    { type: 'series', id: 'recientes', name: 'Lataku · Episodios recientes' },
    ...['series', 'movie'].map((type) => ({
      type,
      id: 'buscar',
      name: 'Lataku',
      extra: [{ name: 'search', isRequired: true }],
    })),
  ],
})
const slugId = (slug: string) => 'lataku:' + Buffer.from(slug).toString('base64url')
const parseId = (value: string) => {
  const match = /^lataku:([\w-]+)(?::(\d+))?$/.exec(value)
  if (!match) return
  return { slug: Buffer.from(match[1], 'base64url').toString(), number: match[2] ? Number(match[2]) : undefined }
}

builder.defineCatalogHandler(async ({ type, id, extra }: { type: string; id: string; extra: Record<string, string> }) => {
  if (id === 'recientes' && type === 'series') {
    const seen = new Set<string>()
    const metas = []
    for (const ep of await api().recent()) {
      if (seen.has(ep.animeSlug)) continue
      seen.add(ep.animeSlug)
      metas.push({ id: slugId(ep.animeSlug), type, name: ep.anime, poster: ep.thumbnail, posterShape: 'landscape', description: `Episodio ${ep.episode} · ${ep.title}` })
    }
    return { metas }
  }
  if (id !== 'buscar' || !extra.search?.trim()) return { metas: [] }
  const results = await api().search(extra.search.trim())
  return { metas: results.filter((item) => item.type === type).map((item) => ({ id: slugId(item.slug), type, name: item.title, poster: item.poster })) }
})

builder.defineMetaHandler(async ({ type, id }: { type: string; id: string }) => {
  const parsed = parseId(id)
  if (!parsed) return { meta: undefined }
  const [anime, episodes] = await Promise.all([api().anime(parsed.slug), api().episodes(parsed.slug)])
  return { meta: {
    id: slugId(parsed.slug), type, name: anime.name, poster: anime.poster, background: anime.background,
    genres: anime.genres, description: anime.description,
    videos: type === 'series' ? episodes.filter((ep) => ep.available).map((ep) => ({
      id: `${slugId(parsed.slug)}:${ep.number}`, title: ep.title, season: ep.season, episode: ep.episode, thumbnail: ep.thumbnail,
    })) : undefined,
  } }
})

builder.defineStreamHandler(async ({ type, id }: { type: string; id: string }) => {
  const parsed = parseId(id)
  if (!parsed) return { streams: [] }
  const episodes = await api().episodes(parsed.slug)
  const episode = episodes.find((ep) => ep.available && (type === 'movie' || ep.number === parsed.number))
  if (!episode) return { streams: [] }
  const servers = await api().servers(parsed.slug, episode.number, episodes)
  const results = await Promise.allSettled(servers.map(async (server) => {
    const { url, headers } = await api().resolve(server)
    return { name: server.name, description: server.label, url, behaviorHints: {
      notWebReady: !!headers || !url.startsWith('https:'),
      proxyHeaders: headers ? { request: headers } : undefined,
    } }
  }))
  return { streams: results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []) }
})

export const addon = legacyAddon
export const addonInterface = builder.getInterface()
const app = express()
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))))
app.get('/healthz', async (_req, res) => {
  try {
    const episodes = await api().recent()
    res.json({ ok: true, episodes: episodes.length })
  } catch (error) {
    console.error('Lataku catalog health check failed', error)
    res.status(502).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Error consultando Lataku',
    })
  }
})
app.use(getRouter(addonInterface))
export default app


