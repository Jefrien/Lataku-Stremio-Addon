import type { Episode } from './types.ts'

type Saga = { start: number; name: string }

// Cada saga termina justo antes del inicio de la siguiente.
const sagasBySlug = new Map<string, readonly Saga[]>([
  ['one-piece-latino', [
    { start: 1, name: 'East Blue' },
    { start: 62, name: 'Arabasta' },
    { start: 136, name: 'Skypiea' },
    { start: 207, name: 'Water 7' },
    { start: 326, name: 'Thriller Bark' },
    { start: 385, name: 'Guerra de Marineford' },
    { start: 517, name: 'Isla Gyojin' },
    { start: 575, name: 'Dressrosa' },
    { start: 747, name: 'Whole Cake Island' },
    { start: 890, name: 'País de Wano' },
    { start: 1086, name: 'Egghead' },
    { start: 1156, name: 'Elbaf' },
  ]],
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
    const label = saga && /^Sinopsis Ep\. \d+$/i.test(e.title) ? '' : e.title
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
