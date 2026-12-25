// Local run: serves public/ and the game server on one port.
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import server from './netlify/server/index.mjs';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
server.removeAllListeners('request');
server.on('request', async (q, r) => {
  const p = normalize(new URL(q.url, 'http://x').pathname);
  try { const f = p === '/' ? '/index.html' : p; const b = await readFile(join(import.meta.dirname, 'public', f)); r.writeHead(200, { 'content-type': T[extname(f)] || 'text/plain' }); r.end(b); }
  catch { r.writeHead(404); r.end('Not found'); }
});
server.listen(process.env.PORT || 8888, () => console.log('http://localhost:' + (process.env.PORT || 8888)));
