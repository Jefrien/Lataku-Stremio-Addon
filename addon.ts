import sdk from 'stremio-addon-sdk'
import { seriesVideos } from './seasons.ts'
import { manifest } from './manifest.ts'
import { details, editions, preview, slugId } from './library.ts'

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
const parseId = (value: string) => {
  const match = /^lataku:([\w-]+)(?::(\d+))?$/.exec(value)
  if (!match) return
  return { slug: Buffer.from(match[1], 'base64url').toString(), number: match[2] ? Number(match[2]) : undefined }
}

builder.defineCatalogHandler(async ({ type, id, extra }: { type: string; id: string; extra: Record<string, string> }) => {
  if ((type === 'series' && ['latino', 'castellano'].includes(id)) || (type === 'movie' && id === 'peliculas')) {
    const metas = [...new Set(editions.values())]
      .filter(e => e.type === type && (type === 'movie' || e.audio.toLowerCase() === id))
      .map(preview)
    return { metas, cacheMaxAge: 3600 }
  }
  if (id === 'recientes' && type === 'series') {
    const seen = new Set<string>()
    const metas = []
    for (const ep of await api.recent(50)) {
      const edition = editions.get(ep.animeSlug)
      const slug = edition?.slugs[0] ?? ep.animeSlug
      if (seen.has(slug) || edition?.type === 'movie' || isFilm(slug)) continue
      seen.add(slug)
      const season = edition && edition.slugs.length > 1 ? edition.slugs.indexOf(ep.animeSlug) + 1 : undefined
      const language = ep.title?.match(/\s+(latino|castellano|catal[aá]n)$/i)?.[1]
      const name = displayName(ep.anime, ep.animeSlug)
      metas.push({
        id: slugId(slug), type,
        name: edition?.name ?? (language && !name.toLowerCase().endsWith(language.toLowerCase()) ? name + ' · ' + language : name),
        poster: ep.thumbnail, posterShape: 'landscape',
        description: season ? `Temporada ${season} · Episodio ${ep.episode}` : `Episodio ${ep.episode}`,
      })
      if (metas.length === 20) break
    }
    return { metas, cacheMaxAge: 120 }
  }
  if (id !== 'buscar' || !extra.search?.trim()) return { metas: [] }
  const results = await api.search(extra.search.trim())
  const unique = new Map()
  for (const item of results) {
    const edition = editions.get(item.slug)
    const category = edition?.type ?? (isFilm(item.slug) ? 'movie' : item.type)
    if (category !== type) continue
    const meta = edition ? preview(edition) : {
      id: slugId(item.slug), type, name: displayName(item.title, item.slug), poster: item.poster,
    }
    unique.set(meta.id, meta)
  }
  return { metas: [...unique.values()], cacheMaxAge: 600 }
})

builder.defineMetaHandler(async ({ type, id }: { type: string; id: string }) => {
  const parsed = parseId(id)
  if (!parsed) return { meta: undefined }
  const edition = editions.get(parsed.slug)
  const slugs = type === 'series' && edition?.type === type ? edition.slugs : [parsed.slug]
  const [parts, external] = await Promise.all([
    Promise.allSettled(slugs.map(async slug => {
      const anime = await api.anime(slug)
      const episodes = type === 'movie' ? [] : Array.isArray(anime.videos) ? anime.videos : await api.episodes(slug)
      return { anime, videos: seriesVideos(slug, episodes), nativeSeasons: new Set(episodes.map(e => e.season)).size > 1 }
    })),
    edition?.type === type ? details(edition) : undefined,
  ])
  const native = parts.find(part => part.status === 'fulfilled' && part.value.nativeSeasons)
  const first = native?.status === 'fulfilled' ? native : parts.find(part => part.status === 'fulfilled')
  if (!first) throw Error('No se pudo cargar la ficha de Lataku')
  const { anime, nativeSeasons, videos: originalVideos } = first.value
  const thumbnails = new Map<string, string>()
  // Solo estas series tienen temporadas contrastadas con Cinemeta.
  if (slugs.length > 1 && Array.isArray(external?.videos)) {
    for (const v of external.videos) {
      if (v.thumbnail?.startsWith('https://')) thumbnails.set(v.season + ':' + v.episode, v.thumbnail)
    }
  }
  function combinedVideos() {
    if (nativeSeasons || slugs.length === 1) return originalVideos
    return parts.flatMap((part, index) => {
      if (part.status === 'rejected') return []
      const season = index + 1
      return part.value.videos.map(v => ({
        ...v, season, thumbnail: thumbnails.get(season + ':' + v.episode) ?? v.thumbnail,
      }))
    })
  }
  const videos = type === 'series' ? combinedVideos() : undefined
  const incomplete = parts.some(part => part.status === 'rejected') || (edition && !external)
  const finished = type === 'movie' || parts.every(part => part.status === 'fulfilled' && part.value.anime.status === 'completed')
  const cacheMaxAge = incomplete ? 60 : finished ? 86400 : 1800
  return { cacheMaxAge, staleRevalidate: 300, staleError: 3600, meta: {
    id: slugId(parsed.slug), type, name: edition?.name ?? displayName(anime.name, parsed.slug),
    poster: external?.poster ?? anime.poster, background: external?.background ?? anime.background,
    releaseInfo: external?.year, runtime: external?.runtime, imdbRating: external?.imdbRating,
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
    return { name: 'Lataku · ' + server.name, description: 'Audio · ' + server.audio, url, behaviorHints: {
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


