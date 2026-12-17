import { createServer } from 'node:http'
import app from './addon.ts'

const port = Number(process.env.PORT || 7000)
createServer(app).listen(port, '0.0.0.0', () =>
  console.log(`Lataku para Stremio en http://localhost:${port}/manifest.json`),
)
