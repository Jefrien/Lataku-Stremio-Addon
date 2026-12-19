# Lataku para Stremio

Addon de Stremio basado en el SDK oficial `stremio-addon-sdk`, con Express y `getRouter`. Vercel dirige las solicitudes al router del SDK.

## Temporadas y sagas

Si la API solo devuelve la temporada 1 y hay más de 100 episodios, el addon
crea bloques de 100 según el número original. Los episodios no disponibles
conservan su posición. Las películas y las series con varias temporadas quedan intactas.

Para personalizar una serie de una sola temporada, agrega una entrada en
`sagasBySlug` de `sagas.ts` con el slug exacto de la API. Ejemplo ficticio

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

## Catálogos y fichas en la versión 1.2.0

El manifiesto incluye selecciones en latino y castellano y una selección de
películas. Para actualizar la lista, edita `library.ts`. Cada entrada relaciona
un ID de IMDb con una edición y sus slugs en orden de temporada. La búsqueda
y recientes agrupan los slugs de esa edición bajo el primero. Cada episodio
conserva el identificador de su fuente para la reproducción.

Las fichas de Spy × Family, Los diarios de la boticaria y Jujutsu Kaisen
agrupan tres temporadas por idioma. Si falla una temporada, las demás
conservan su numeración. Las series sin configuración mantienen su ficha.

Para las ediciones registradas se consulta Cinemeta por ID público de IMDb
con un límite de 2,2 segundos. Se utilizan portadas, fondos, año, duración
y puntuación cuando están disponibles. Las miniaturas de MetaHub se asignan
solo a las series agrupadas cuya numeración coincide con Cinemeta.
Si la consulta falla se conservan los datos de Lataku y se reduce la caché
de la ficha a un minuto. Los enlaces de reproducción no se envían a Cinemeta.

## Catálogo y reproducción

El addon reconstruye el nombre desde el slug si la API devuelve «Sinopsis».
En la búsqueda, los segmentos completos `film`, `movie` y `película` del slug
identifican películas. Recientes solicita hasta 50 entradas y muestra como
máximo 20 series distintas.

El router indica dos minutos de caché para recientes, diez para búsquedas,
treinta para series en emisión y un día para películas y series finalizadas.
No establece caché para las URL de reproducción.

La búsqueda de streams dispone de 12 segundos en total, con un máximo de
5 segundos por resolución en paralelo. Si falla una alternativa se conservan
las demás. Si todas fallan, el SDK devuelve HTTP 500. Una lista de servidores
vacía devuelve HTTP 200 con `streams: []`.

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
