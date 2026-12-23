// Minimal static server for the generated site (.output/public), behaving like Apache
// for our purposes: directories → index.html, unknown paths → 404.html with status 404.
//   node scripts/serve-static.mjs [port]
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

const ROOT = '.output/public'
const PORT = Number(process.argv[2] || process.env.PORT || 4300)
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.xml': 'application/xml', '.txt': 'text/plain',
}

export function startServer(port = PORT) {
  const server = createServer((req, res) => {
    let p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html')
    let status = 200
    if (!existsSync(p)) {
      p = join(ROOT, '404.html')
      status = 404
    }
    res.writeHead(status, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' })
    createReadStream(p).pipe(res)
  })
  return new Promise((resolve) => server.listen(port, () => resolve(server)))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await startServer()
  console.log(`serving ${ROOT} on http://localhost:${PORT}`)
}
