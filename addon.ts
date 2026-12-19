import sdk from 'stremio-addon-sdk'
import { seriesVideos } from './seasons.ts'
import { manifest } from './manifest.ts'

import express from 'express'
import { lataku } from './api.ts'
import { fileURLToPath } from 'node:url'

const { addonBuilder, getRouter } = sdk
const api = lataku()
const builder = new addonBuilder(manifest)

function displayName(name: string | undefined, slug: string) {
  if (name?.trim() && !/^sinopsis$/i.test(name.trim())) return name.trim()
  return slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

function isFilm(slug: string) {
  return /(?:^|-)(?:film|movie|pel[ií]cula)(?:-|$)/i.test(slug)
}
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
    for (const ep of await api.recent(50)) {
      if (seen.has(ep.animeSlug) || isFilm(ep.animeSlug)) continue
      seen.add(ep.animeSlug)
      const language = ep.title?.match(/\s+(latino|castellano|catal[aá]n)$/i)?.[1]
      const name = displayName(ep.anime, ep.animeSlug)
      metas.push({
        id: slugId(ep.animeSlug), type,
        name: language && !name.toLowerCase().endsWith(language.toLowerCase()) ? name + ' · ' + language : name,
        poster: ep.thumbnail, posterShape: 'landscape', description: `Episodio ${ep.episode}`,
      })
      if (metas.length === 20) break
    }
    return { metas, cacheMaxAge: 120 }
  }
  if (id !== 'buscar' || !extra.search?.trim()) return { metas: [] }
  const results = await api.search(extra.search.trim())
  const metas = results.filter(item => (isFilm(item.slug) ? 'movie' : item.type) === type)
    .map(item => ({ id: slugId(item.slug), type, name: displayName(item.title, item.slug), poster: item.poster }))
  return { metas, cacheMaxAge: 600 }
})

builder.defineMetaHandler(async ({ type, id }: { type: string; id: string }) => {
  const parsed = parseId(id)
  if (!parsed) return { meta: undefined }
  const anime = await api.anime(parsed.slug)
  const videos = type === 'series'
    ? seriesVideos(parsed.slug, Array.isArray(anime.videos) ? anime.videos : await api.episodes(parsed.slug))
    : undefined
  const cacheMaxAge = type === 'movie' || anime.status === 'completed' ? 86400 : 1800
  return { cacheMaxAge, staleRevalidate: 300, staleError: 3600, meta: {
    id: slugId(parsed.slug), type, name: displayName(anime.name, parsed.slug), poster: anime.poster, background: anime.background,
    genres: anime.genres, description: anime.description,
    videos,
  } }
})

builder.defineStreamHandler(async ({ type, id }: { type: string; id: string }) => {
  const parsed = parseId(id)
  if (!parsed) return { streams: [] }
  const client = lataku(undefined, AbortSignal.timeout(12000))
  const episodes = await client.episodes(parsed.slug)
  const episode = episodes.find((ep) => ep.available && (type === 'movie' || ep.number === parsed.number))
  if (!episode) return { streams: [] }
  const servers = await client.servers(parsed.slug, episode.number, episodes)
  const results = await Promise.allSettled(servers.map(async (server) => {
    const { url, headers } = await client.resolve(server)
    return { name: server.name, description: server.label, url, behaviorHints: {
      notWebReady: !!headers || !url.startsWith('https:'),
      proxyHeaders: headers ? { request: headers } : undefined,
    } }
  }))
  const streams = results.flatMap((result, index) => {
    if (result.status === 'fulfilled') return [result.value]
    console.warn('Lataku: fallo de resolución', servers[index].name, episode.number)
    return []
  })
  if (servers.length && !streams.length) throw Error('Fallaron todos los servidores de Lataku')
  return { streams }
})

export const addonInterface = builder.getInterface()
const app = express()
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))))
app.get('/healthz', async (_req, res) => {
  try {
    const episodes = await api.recent()
    res.json({ ok: true, episodes: episodes.length })
  } catch (error) {
    console.error('Lataku catalog health check failed', error)
    res.status(502).json({
      ok: false,
      error: 'Error consultando Lataku',
    })
  }
})
app.use(getRouter(addonInterface))
export default app


