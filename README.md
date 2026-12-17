# Lataku para Stremio

Addon de Stremio basado en el SDK oficial `stremio-addon-sdk`, con Express y `getRouter`. Vercel dirige las solicitudes al router del SDK.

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
