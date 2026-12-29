import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const files = new Set([
  'index.html', 'style.css', 'app.js', 'statistics.mjs', 'tests/dashboard.html',
  'data/power655.csv', 'data/mega645.csv', 'data/report.json', 'data/sources.json'
]);
const types = {html: 'text/html', css: 'text/css', js: 'text/javascript',
  mjs: 'text/javascript', json: 'application/json', csv: 'text/csv'};

export function serve() {
  return createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const name = path === '/' ? 'index.html' : path.slice(1);
    if (!['GET', 'HEAD'].includes(req.method) || !files.has(name)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const content = await readFile(new URL('../' + name, import.meta.url));
      res.writeHead(200, {
        'Content-Type': types[name.split('.').at(-1)] + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      }).end(content);
    } catch {
      res.writeHead(500).end('Could not load dashboard file');
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 8000);
  serve().listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
}
