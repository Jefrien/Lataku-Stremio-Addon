# Lataku para Stremio

Addon serverless para Stremio, desplegable en Vercel. Requiere Node.js 22.18+ y pnpm para desarrollo local.

## Despliegue en Vercel

Importa el repositorio `Jefrien/Lataku-Stremio-Addon` en Vercel y configura la variable de entorno `API_BASE_URL` con `https://lataku.jefrien.dev/` en Production, Preview y Development. Usa la raíz del proyecto. Vercel detecta las funciones en `api/`; no hace falta configurar un directorio de salida ni un comando de build personalizado. Cada push a `main` genera un despliegue.

Al terminar, instala el addon desde `https://TU-DOMINIO-VERCEL/manifest.json` en Stremio. La función `api/[...path]/index.ts` entrega manifiesto, catálogos, fichas y streams y llama a Lataku desde el servidor.

## Desarrollo local

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env
pnpm start
```

Pon `API_BASE_URL=https://lataku.jefrien.dev/` en `.env`. El servidor local publica el manifiesto en `http://127.0.0.1:7000/manifest.json`.

El addon ofrece recientes, búsqueda, fichas, episodios y streams. Omite episodios no disponibles y prioriza MP4Upload. Stremio controla la reproducción y recibe cabeceras del proveedor cuando están disponibles.

`pnpm build` comprueba tipos. `pnpm test` corre las pruebas.
