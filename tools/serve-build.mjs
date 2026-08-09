import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, relative, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'build/web-mobile');
const port = Number(process.env.PORT ?? 7456);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
};

createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const requested = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  const fromRoot = relative(root, requested);
  if (fromRoot.startsWith('..') || !existsSync(requested) || !statSync(requested).isFile()) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, {
    'Content-Type': mimeTypes[extname(requested)] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  createReadStream(requested).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${String(port)}/`);
});
