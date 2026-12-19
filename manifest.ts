const types = ['series', 'movie']
export const manifest = {
  id: 'dev.jefrien.lataku',
  version: '1.2.0',
  name: 'Lataku',
  logo: 'https://lataku-stremio-addon.vercel.app/lataku-logo.png',
  stremioAddonsConfig: {
    issuer: 'https://stremio-addons.net',
    signature: 'eyJhbGciOiJkaXIiLCJlbmMiOiJBMTI4Q0JDLUhTMjU2In0.._EUxJqBFJ90bvbqHiCyFUQ.yUljgN0YgilqFwCsjSfTTQ1Nz5IGY0mnsu72Sk87Uh3CY0znwMhOhEZSnzmUHp3xBjQFUXY11sBREOK4Z2eGZBIURdqAwfQTviOxtMVZtLRDWAPjBYMVt3LLRzB7k3Bs.3h-wvoFM_DjH0l6V1BHJAw',
  },
  description: 'Anime y episodios recientes con opciones de audio en español latino.',
  background: 'https://lataku-stremio-addon.vercel.app/lataku-background.png',
  types,
  resources: ['catalog', 'meta', 'stream'],
  idPrefixes: ['lataku:'],
  catalogs: [
    { type: 'series', id: 'recientes', name: 'Lataku · Episodios recientes' },
    { type: 'series', id: 'latino', name: 'Lataku · Selección en latino' },
    { type: 'series', id: 'castellano', name: 'Lataku · Selección en castellano' },
    { type: 'movie', id: 'peliculas', name: 'Lataku · Películas destacadas' },
    ...types.map((type) => ({
      type,
      id: 'buscar',
      name: 'Lataku',
      extra: [{ name: 'search', isRequired: true }],
    })),
  ],
}
