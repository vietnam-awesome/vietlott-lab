import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  woff2: 'font/woff2',
  txt: 'text/plain',
  json: 'application/json',
  csv: 'text/csv',
};

export function serve(root = new URL('../dist/', import.meta.url)) {
  return createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const name = path === '/' ? 'index.html' : path.slice(1);
    if (
      !['GET', 'HEAD'].includes(req.method) ||
      !/^(?:index\.html|(?:beui|font)-license\.txt|(?:assets|data)\/[a-zA-Z0-9_-]+(?:\.[a-z0-9]+)?)$/.test(
        name,
      )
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
