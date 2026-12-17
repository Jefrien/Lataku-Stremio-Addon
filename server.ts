import { createServer } from 'node:http'
import { lataku } from './api.ts'
import { addon } from './addon.ts'

const api = lataku()
const port = Number(process.env.PORT || 7000)

createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Access-Control-Allow-Origin', '*')
  try {
    const { pathname } = new URL(req.url!, 'http://localhost')
    const result = await addon(api, pathname)
    if (!result) res.statusCode = 404
    res.end(JSON.stringify(result ?? { error: 'Ruta desconocida' }))
  } catch (error) {
    res.statusCode = 502
    res.end(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Error de consulta',
      }),
    )
  }
}).listen(port, '127.0.0.1', () =>
  console.log(`Lataku para Stremio en http://127.0.0.1:${port}/manifest.json`),
)
