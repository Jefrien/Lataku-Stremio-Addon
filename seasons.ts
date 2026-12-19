import type { Episode } from './types.ts'

import { sagasBySlug } from './sagas.ts'

export function seriesVideos(slug: string, episodes: Episode[], sagas = sagasBySlug.get(slug)) {
  const singleSeason = episodes.every(e => e.season === 1)
  const group = singleSeason && (sagas?.length || episodes.length > 100)
  const seriesId = 'lataku:' + Buffer.from(slug).toString('base64url')
  const available = episodes.filter(e => e.available)
  if (group) available.sort((a, b) => a.episode - b.episode)

  return available.map(e => {
    const video = {
      id: seriesId + ':' + e.number,
      title: /^Sinopsis(?: Ep\. \d+)?$/i.test(e.title) ? 'Episodio ' + e.episode : e.title,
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
    const label = video.title
    const original = label?.match(/\b(?:ep\.?|episodio|cap[ií]tulo)\s*(\d+)\b/i)
    const title = Number(original?.[1]) === e.episode
      ? label
      : [`Episodio ${e.episode}`, label].filter(Boolean).join(' · ')
    return {
      ...video,
      season: index + 1,
      episode: e.episode - (saga?.start ?? index * 100 + 1) + 1,
      title: saga ? saga.name + ' · ' + title : title,
    }
  })
}
