# Lataku para Stremio

Addon local para consultar anime y episodios desde Stremio. Requiere Node.js 22.18+ y pnpm.

## Instalación en PowerShell

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env
pnpm start
```

Copia el ejemplo solo la primera vez. En `.env` define `API_BASE_URL=https://lataku.jefrien.dev/`. Usa la raíz sin el sufijo `/api`. El puerto se puede cambiar con `PORT`.

Pega `http://127.0.0.1:7000/manifest.json` en el buscador de complementos de Stremio de escritorio e instala Lataku. Mantén Node en ejecución en el mismo equipo.

El addon ofrece recientes, búsqueda de series y películas, fichas, episodios y streams. Omite episodios no disponibles y prioriza MP4Upload entre los enlaces resueltos. Stremio controla la reproducción y recibe las cabeceras del proveedor mediante `proxyHeaders` cuando están disponibles.

Ejecuta `pnpm build` para comprobar los tipos y `pnpm test` para correr las pruebas.
