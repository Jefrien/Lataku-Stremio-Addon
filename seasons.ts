import type { Episode } from './types.ts'

type Saga = { start: number; name: string }

// Cada saga termina justo antes del inicio de la siguiente.
const sagasBySlug = new Map<string, readonly Saga[]>([
  // ['mi-anime', [{ start: 1, name: 'Origen' }, { start: 41, name: 'El viaje' }]],
])

export function seriesVideos(slug: string, episodes: Episode[], sagas = sagasBySlug.get(slug)) {
  const singleSeason = episodes.every(e => e.season === 1)
  const group = singleSeason && (sagas?.length || episodes.length > 100)
  const seriesId = 'lataku:' + Buffer.from(slug).toString('base64url')
  const available = episodes.filter(e => e.available)
  if (group) available.sort((a, b) => a.episode - b.episode)

  return available.map(e => {
    const video = {
      id: seriesId + ':' + e.number,
      title: e.title,
      season: e.season,
      episode: e.episode,
      thumbnail: e.thumbnail,
    }
    if (!group || e.episode < 1) return video

    const index = sagas?.length
      ? sagas.findLastIndex(saga => saga.start <= e.episode)
      : Math.floor((e.episode - 1) / 100)
    if (index < 0) return video
    const saga = sagas?.[index]
    const original = e.title?.match(/\b(?:ep\.?|episodio|cap[ií]tulo)\s*(\d+)\b/i)
    const title = Number(original?.[1]) === e.episode
      ? e.title
      : [`Episodio ${e.episode}`, e.title].filter(Boolean).join(' · ')
    return {
      ...video,
      season: index + 1,
      episode: e.episode - (saga?.start ?? index * 100 + 1) + 1,
      title: saga ? saga.name + ' · ' + title : title,
    }
  })
}
