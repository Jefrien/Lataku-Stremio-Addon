type Edition = {
  name: string
  imdb: string
  type: 'series' | 'movie'
  slugs: string[]
  audio: string
}

export const editions = new Map<string, Edition>()

function register(name: string, imdb: string, audio: string, slugs: string[], type: Edition['type'] = 'series') {
  const edition = { name: name + ' · ' + audio, imdb, type, slugs, audio }
  for (const slug of slugs) editions.set(slug, edition)
}

for (const lang of ['latino', 'castellano']) {
  const audio = lang === 'latino' ? 'Latino' : 'Castellano'
  register('Los diarios de la boticaria', 'tt26743760', audio, [
    lang === 'latino' ? 'los-diarios-de-la-boticaria' : 'los-diarios-de-la-boticaria-castellano',
    'los-diarios-de-la-boticaria-s2-' + lang, 'los-diarios-de-la-boticaria-s3-' + lang,
  ])
  register('Spy × Family', 'tt13706018', audio, [
    'spy-x-family-' + lang, 'spy-x-family-s2-' + lang,
    lang === 'latino' ? 'spy-x-family-temporada-3' : 'spy-x-family-s3-castellano',
  ])
  register('Jujutsu Kaisen', 'tt12343534', audio, [
    'jujutsu-kaisen-' + lang, 'jujutsu-kaisen-s2-' + lang, 'jujutsu-kaisen-s3-' + lang,
  ])
  register('One Piece', 'tt0388629', audio, ['one-piece-' + lang])
  register('Naruto', 'tt0409591', audio, ['naruto-' + lang])
  register('Naruto Shippuden', 'tt0988824', audio, ['naruto-shippuden-' + lang])
  register('Frieren: Más allá del final del viaje', 'tt22248376', audio, ['frieren-mas-alla-del-final-del-viaje-' + lang])
  register('One Piece Film: Red', 'tt16183464', audio, ['one-piece-film-red-' + lang], 'movie')
  register('Spy × Family Código: Blanco', 'tt26684398', audio, ['spy-family-codigo-blanco-' + lang], 'movie')
  register('Jujutsu Kaisen 0', 'tt14331144', audio, ['jujutsu-kaisen-0-movie-' + lang], 'movie')
}
register('One Piece Film: Red', 'tt16183464', 'Catalán', ['one-piece-film-red-catalan'], 'movie')

export const slugId = (slug: string) => 'lataku:' + Buffer.from(slug).toString('base64url')

export function preview(edition: Edition) {
  return {
    id: slugId(edition.slugs[0]), type: edition.type, name: edition.name,
    poster: 'https://images.metahub.space/poster/medium/' + edition.imdb + '/img',
  }
}

type Details = {
  poster?: string
  background?: string
  year?: string
  runtime?: string
  imdbRating?: string
  videos?: { season: number; episode: number; thumbnail?: string }[]
}

export async function details(edition: Edition): Promise<Details | undefined> {
  try {
    const response = await fetch(`https://v3-cinemeta.strem.io/meta/${edition.type}/${edition.imdb}.json`, {
      signal: AbortSignal.timeout(2200),
    })
    if (!response.ok) return
    const { meta } = await response.json()
    if (meta?.id !== edition.imdb || meta.type !== edition.type) return
    return meta
  } catch {
    // La ficha local sigue disponible si Cinemeta no responde.
    return
  }
}
