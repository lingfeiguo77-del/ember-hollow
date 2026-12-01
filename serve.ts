// Ember Hollow — a small static server for local play-testing only (port 8080).
// It is not part of the graded game. Serves game/ at / and screenshots/ at
// /screenshots/, nothing else, no network.

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = 8080;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function serveFile(res: any, file: string): void {
  const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(file));
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  let base = join(ROOT, 'game');
  if (rel.startsWith('/screenshots/')) {
    base = join(ROOT, 'screenshots');
    rel = rel.slice('/screenshots'.length);
  }
  const file = resolve(join(base, normalize(rel)));
  if (!file.startsWith(base) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found\n');
    return;
  }
  serveFile(res, file);
});

server.listen(PORT, () => {
  console.log(`Ember Hollow: play at http://localhost:${PORT}/`);
  console.log(`Shots: http://localhost:${PORT}/?shot=day&seed=7 (day, night, end)`);
});
