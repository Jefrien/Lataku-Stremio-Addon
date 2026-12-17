import type { VercelRequest, VercelResponse } from '@vercel/node'
import { lataku } from '../api.ts'
import { addon } from '../addon.ts'

const api = lataku()

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Método no permitido' })
  }
  try {
    const urlPath = new URL(req.url ?? '/', 'https://vercel.invalid').pathname
    const fromRequestUrl = urlPath.replace(/^\/(?:api\/)?/, '')
    let path = /^(catalog|meta|stream)\//.test(fromRequestUrl)
      ? fromRequestUrl
      : Array.isArray(req.query.path)
        ? req.query.path.join('/')
        : typeof req.query.path === 'string'
          ? req.query.path
          : fromRequestUrl
    path = path.replace(/^\/+/, '').replace(/^api\//, '')
    if (path === 'manifest' || path === 'manifest.json' || path === '') {
      path = 'manifest.json'
    }
    const result = await addon(api, '/' + path)
    if (!result) return res.status(404).json({ error: 'Ruta desconocida', path, urlPath, query: req.query })
    return res.status(200).json(result)
  } catch (error) {
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'Error consultando Lataku',
    })
  }
}
