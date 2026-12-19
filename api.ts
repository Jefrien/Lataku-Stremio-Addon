import {
  safeUrl,
  type Anime,
  type Episode,
  type Recent,
  type Result,
  type Server,
  type Stream,
} from './types.ts'

function priority(server: Server) {
  const url = safeUrl(server.originalUrl)
  const host = url ? new URL(url).hostname : ''
  return /mp4[\s_-]*upload/i.test(server.name) ||
    /(^|\.)mp4upload\.com$/i.test(host)
    ? 0
    : 1
}
export function lataku(
  base = process.env.API_BASE_URL || 'https://lataku.jefrien.dev/',
  deadline?: AbortSignal,
) {
  if (!safeUrl(base)) throw Error('Configura API_BASE_URL en .env')
  const root = new URL(base!)
  root.pathname = root.pathname.replace(/\/?$/, '/api/')
  async function get<T>(
    path: string,
    params?: Record<string, string>,
  ): Promise<T> {
    const url = new URL(path, root)
    url.search = new URLSearchParams(params).toString()
    const timeout = AbortSignal.timeout(path === 'parse' ? 5000 : 15000)
    const response = await fetch(url, {
      headers: { Origin: 'https://lataku-stremio-addon.vercel.app' },
      signal: deadline ? AbortSignal.any([deadline, timeout]) : timeout,
      redirect: 'error',
    }).catch(() => {
      throw Error('No se pudo conectar con Lataku.')
    })
    const body = await response.text()
    let data: any
    try { data = JSON.parse(body) } catch { data = null }
    if (!response.ok || !data || data.error) {
      const detail = !data && body ? ': ' + body.replace(/\s+/g, ' ').slice(0, 240) : ''
      throw Error(data?.error || 'Lataku HTTP ' + response.status + detail)
    }
    return data
  }
  function segment(slug: string) {
    if (!slug.trim() || /^\.{1,2}$/.test(slug)) throw Error('Anime inválido')
    return encodeURIComponent(slug)
  }
  async function episodeList(path: string) {
    const data = await get<{ episodes: Episode[] }>(path)
    if (!Array.isArray(data.episodes)) throw Error('Lista de episodios inválida')
    return data.episodes
  }
  const episodes = (slug: string) => episodeList('anime/' + segment(slug) + '/episodes')
  async function servers(slug: string, number: number, list?: Episode[]) {
    if (!Number.isSafeInteger(number) || number < 1)
      throw Error('Número inválido')
    if (
      !(list ?? (await episodes(slug))).some(
        (e) => e.number === number && e.available,
      )
    )
      throw Error('Episodio no disponible')
    const data = await get<{ servers: Server[] }>(
      `episodes/${segment(slug)}/${number}/servers`,
    )
    return (data.servers ?? [])
      .sort((a, b) => priority(a) - priority(b))
      .map((s) => ({
        ...s,
        label:
          s.name +
          ' · ' +
          (s.dubLang
            ? { lat: 'Latino', esp: 'Castellano', cat: 'Catalán' }[s.dubLang]
            : s.dub
              ? 'Doblado'
              : 'Sin doblaje'),
      }))
  }
  async function resolve(s: Server) {
    const parser = safeUrl(s.parserUrl)
    const url64 =
      (parser && new URL(parser).searchParams.get('url64')) ||
      Buffer.from(s.originalUrl).toString('base64url')
    const result = await get<Stream>('parse', { url64 })
    if (!safeUrl(result.url)) throw Error('Enlace de video inválido')
    return result
  }
  return {
    episodes,
    servers,
    resolve,
    anime: (slug: string) => get<Anime>('anime/' + segment(slug)),
    async recent(limit = 20) {
      const data = await get<{ episodes: Recent[] }>('recents', { limit: String(limit) })
      if (!Array.isArray(data.episodes) || data.episodes.some(e => !e?.animeSlug || !e.anime))
        throw Error('Catálogo de recientes inválido')
      return data.episodes
    },
    async search(q: string) {
      if (!q.trim()) throw Error('Escribe el nombre de un anime')
      return (
        (await get<{ results: Result[] }>('search', { q: q.trim() })).results ??
        []
      )
    },
  }
}
export type Api = ReturnType<typeof lataku>
