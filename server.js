// Tiny dependency-free static server for local play and the Bash preview.
// Usage: npm start  (PORT env var optional, default 3000)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { attachWebSocket } from './server/ws.js';
import { RoomHub } from './server/rooms.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 3000;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.md': 'text/plain; charset=utf-8',
};

/** This laptop's addresses on local networks (Wi-Fi, hotspot, LAN cable). */
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) continue;
      // Windows Mobile Hotspot is always 192.168.137.1: list it first
      out.push({ address: a.address, score: a.address === '192.168.137.1' ? 0 : /wi-?fi|wlan|wl/i.test(name) ? 1 : 2 });
    }
  }
  return out.sort((x, y) => x.score - y.score).map((a) => a.address);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/info') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ lan: lanAddresses(), port, rooms: true }));
      return;
    }
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (path === '' || path.endsWith(sep)) path = join(path, 'index.html');
    const file = join(root, path);
    const rel = file.slice(root.length).split(sep).join('/');
    const allowed = /^(index\.html|operator\.html|card\.html|manifest\.webmanifest|sw\.js|src\/|assets\/)/.test(rel) && !rel.split('/').some((part) => part.startsWith('.'));
    if (!file.startsWith(root) || !allowed) throw new Error('forbidden');
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
});

const hub = new RoomHub();
let ids = 0;
attachWebSocket(server, '/ws', (client) => {
  client.id = ++ids;
  client.on('message', (msg) => hub.handle(client, msg));
  client.on('close', () => hub.leave(client));
});

server.listen(port, '0.0.0.0', () => {
  console.log(`HYPE FIGHT running on http://localhost:${port}`);
  for (const ip of lanAddresses()) console.log(`  phones on this network: http://${ip}:${port}`);
});
