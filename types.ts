export interface Recent {
  id: string
  animeSlug: string
  anime: string
  episode: number
  title: string
  url: string
  thumbnail?: string
  date?: string
}
export interface Result {
  title: string
  slug: string
  type: 'movie' | 'series'
  poster?: string
}
export interface Episode {
  id: string
  title: string
  number: number
  episode: number
  season: number
  available: boolean
  thumbnail?: string
}
export interface Anime {
  id: string
  name: string
  type: Result['type']
  status: 'ongoing' | 'completed'
  poster?: string
  description?: string
  background?: string
  genres: string[]
  videos: Episode[]
  website: string
  links: { name: string; category: string; url: string }[]
  behaviorHints?: { defaultVideoId: string }
}
interface Source {
  name: string
  originalUrl: string
  dub: boolean
  dubLang?: 'lat' | 'esp' | 'cat'
}
export interface Server extends Source {
  parserUrl?: string
}
export interface Stream extends Source {
  url: string
  headers?: Record<string, string>
}

export function safeUrl(value?: string) {
  if (!value) return
  try {
    const url = new URL(value)
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password)
      return url.href
  } catch {
    return
  }
}
