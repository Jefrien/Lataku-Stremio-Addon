# Lataku para Stremio

Addon de Stremio basado en el SDK oficial `stremio-addon-sdk`, con Express y `getRouter`. Vercel dirige las solicitudes al router del SDK.

## Temporadas y sagas

Si la API solo devuelve la temporada 1 y hay más de 100 episodios, el addon
crea bloques de 100 según el número original. Los episodios no disponibles
conservan su posición. Las películas y las series con varias temporadas quedan intactas.

Para personalizar una serie de una sola temporada, agrega una entrada en
`sagasBySlug` de `seasons.ts` con el slug exacto de la API. Ejemplo ficticio

```ts
['mi-anime', [
  { start: 1, name: 'Origen' },
  { start: 41, name: 'El viaje' },
  { start: 81, name: 'Regreso' },
]],
```

Empieza en 1 y ordena los inicios de menor a mayor. Cada saga ocupa una
temporada y su nombre aparece en los títulos. La última incluye los episodios
futuros. Esta configuración sustituye los bloques incluso en series cortas.
Vuelve a desplegar el addon para aplicar los cambios.

## Vercel

Importa `Jefrien/Lataku-Stremio-Addon`, usa la raíz del repositorio y configura `API_BASE_URL=https://lataku.jefrien.dev/` para Production, Preview y Development. El manifiesto queda en `https://TU-DOMINIO-VERCEL/manifest.json`.

## Local

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env
pnpm start
```

El addon incluye episodios recientes, búsqueda, fichas y streams. Prioriza MP4Upload y pasa cabeceras del proveedor al cliente Stremio cuando se proporcionan.

`pnpm build` valida tipos y `pnpm test` ejecuta pruebas.
