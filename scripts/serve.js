import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

import {routes} from '../src/routes.js';
import {games} from '../src/catalog.js';

const pages = new Set([
  'index.html',
  ...routes.map((r) => r.path + 'index.html'),
  'index.md',
  'llms.txt',
  'llms-full.txt',
  'agents.md',
  'robots.txt',
  'sitemap.xml',
  'share.jpg',
  'favicon.svg',
  'font-license.txt',
  'beui-license.txt',
  ...Object.values(games).flatMap(([, , slug]) => [slug + '.html', slug + '.md']),
]);

const types = {
  md: 'text/markdown; charset=utf-8',
  xml: 'application/xml',
  jpg: 'image/jpeg',
  svg: 'image/svg+xml',
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  woff2: 'font/woff2',
  txt: 'text/plain; charset=utf-8',
  json: 'application/json',
  csv: 'text/csv',
};

export function serve(root = new URL('../dist/', import.meta.url)) {
  return createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    if (
      ['GET', 'HEAD'].includes(req.method) &&
      routes.some((route) => path === '/' + route.path.slice(0, -1))
    ) {
      res.writeHead(301, {Location: path + '/'}).end();
      return;
    }
    const name = path.slice(1) + (path.endsWith('/') ? 'index.html' : '');
    if (
      !['GET', 'HEAD'].includes(req.method) ||
      (!pages.has(name) && !/^(?:assets|data)\/[a-zA-Z0-9_-]+(?:\.[a-z0-9]+)?$/.test(name))
    ) {
      res.writeHead(404).end();
      return;
    }
    try {
      const content = await readFile(new URL(name, root));
      res
        .writeHead(200, {
          'Content-Type': types[name.split('.').at(-1)] ?? 'text/plain',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        .end(content);
    } catch (error) {
      if (error.code === 'ENOENT') return res.writeHead(404).end();
      res.writeHead(500).end('Could not load dashboard file');
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 8000);
  serve().listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
}
