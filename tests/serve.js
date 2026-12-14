import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const mount = '/SITE-DE-CARRO/';
const media = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};
let revision;

createServer(async (request, response) => {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (!path.startsWith(mount)) {
      response.writeHead(404).end();
      return;
    }
    if (request.headers['x-motornews-offline'] === 'true') {
      response.destroy();
      return;
    }
    const part = path.slice(mount.length) || 'index.html';
    if (part === '__test_revision' && request.method === 'GET') {
      const url = new URL(request.url, 'http://127.0.0.1');
      revision = url.searchParams.get('value');
      response.writeHead(204).end();
      return;
    }
    if (part === 'assets/offline-cache.js' && revision) {
      const source = await readFile(resolve(root, part), 'utf8');
      response.writeHead(200, { 'Content-Type': media['.js'], 'Cache-Control': 'no-store' })
        .end(source.replace(/export const version = '[^']+';/, 'export const version = ' + JSON.stringify(revision) + ';'));
      return;
    }
    const safe = /^(?:assets\/(?:vendor\/)?[a-z0-9.-]+|[a-z0-9_-]+\.(?:webmanifest|html|js))$/iu.test(part);
    const file = safe ? resolve(root, part) : null;
    const matches = file && (await stat(file).catch(() => null))?.isFile();
    const target = matches ? file : resolve(root, '404.html');
    response.writeHead(matches ? 200 : 404, {
      'Content-Type': media[extname(target)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(target).pipe(response);
  } catch {
    response.writeHead(400).end();
  }
}).listen(Number(process.env.PORT ?? 4182), '127.0.0.1');
