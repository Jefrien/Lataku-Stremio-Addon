import type { Api } from './api.ts'
const types = ['series', 'movie']
export const manifest = {
  id: 'dev.jefrien.lataku',
  version: '1.0.0',
  name: 'Lataku',
  logo: 'https://lataku-stremio-addon.vercel.app/lataku-logo.png',
  stremioAddonsConfig: {
    issuer: 'https://stremio-addons.net',
    signature: 'eyJhbGciOiJkaXIiLCJlbmMiOiJBMTI4Q0JDLUhTMjU2In0.._EUxJqBFJ90bvbqHiCyFUQ.yUljgN0YgilqFwCsjSfTTQ1Nz5IGY0mnsu72Sk87Uh3CY0znwMhOhEZSnzmUHp3xBjQFUXY11sBREOK4Z2eGZBIURdqAwfQTviOxtMVZtLRDWAPjBYMVt3LLRzB7k3Bs.3h-wvoFM_DjH0l6V1BHJAw',
  },
  description: 'Anime y episodios recientes en español',
  types,
  resources: ['catalog', 'meta', 'stream'],
  idPrefixes: ['lataku:'],
  catalogs: [
    { type: 'series', id: 'recientes', name: 'Lataku · Episodios recientes' },
    ...types.map((type) => ({
      type,
      id: 'buscar',
      name: 'Lataku',
      extra: [{ name: 'search', isRequired: true }],
    })),
  ],
}
const id = (slug: string) => 'lataku:' + Buffer.from(slug).toString('base64url')

export async function addon(api: Api, path: string) {
  if (path === '/manifest.json') return manifest
  const match =
    /^\/(catalog|meta|stream)\/(series|movie)\/([^/]+)(?:\/([^/]+))?\.json$/.exec(
      path,
    )
  if (!match) return
  const [, resource, type, raw, extra] = match
  const key = decodeURIComponent(raw)
  if (resource === 'catalog') {
    if (key === 'recientes' && type === 'series') {
      const seen = new Set<string>()
      const metas = []
      for (const e of await api.recent()) {
        if (seen.has(e.animeSlug)) continue
        seen.add(e.animeSlug)
        metas.push({
          id: id(e.animeSlug),
          type,
          name: e.anime,
          poster: e.thumbnail,
          posterShape: 'landscape',
          description: 'Episodio ' + e.episode + ' · ' + e.title,
        })
      }
      return { metas }
    }
    if (key !== 'buscar') return
    const q = new URLSearchParams(extra).get('search')?.trim()
    return {
      metas: q
        ? (await api.search(q))
            .filter((r) => r.type === type)
            .map((r) => ({
              type,
              id: id(r.slug),
              name: r.title,
              poster: r.poster,
            }))
        : [],
    }
  }
  const parts = /^lataku:([\w-]+)(?::(\d+))?$/.exec(key)
  if (!parts) return
  const slug = Buffer.from(parts[1], 'base64url').toString()
  if (resource === 'meta') {
    const [a, list] = await Promise.all([api.anime(slug), api.episodes(slug)])
    return {
      meta: {
        id: id(slug),
        type,
        name: a.name,
        poster: a.poster,
        background: a.background,
        genres: a.genres,
        description: a.description,
        videos:
          type === 'series'
            ? list
                .filter((e) => e.available)
                .map((e) => ({
                  id: id(slug) + ':' + e.number,
                  title: e.title,
                  season: e.season,
                  episode: e.episode,
                  thumbnail: e.thumbnail,
                }))
            : undefined,
      },
    }
  }
  const list = await api.episodes(slug)
  const episode = list.find(
    (e) => e.available && (type === 'movie' || e.number === Number(parts[2])),
  )
  if (!episode) return { streams: [] }
  const servers = await api.servers(slug, episode.number, list)
  const results = await Promise.allSettled(
    servers.map(async (s) => {
      const { url, headers } = await api.resolve(s)
      return {
        name: 'Lataku',
        description: s.label,
        url,
        behaviorHints: {
          notWebReady: !!headers || !url.startsWith('https:'),
          proxyHeaders: headers ? { request: headers } : undefined,
        },
      }
    }),
  )
  return {
    streams: results.flatMap((r) =>
      r.status === 'fulfilled' ? [r.value] : [],
    ),
  }
}
