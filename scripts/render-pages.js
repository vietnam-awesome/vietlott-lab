import {build} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {mkdir, writeFile} from 'node:fs/promises';
import {load} from 'cheerio';
import {games as catalog} from '../src/catalog.js';
import {routes, pageMeta} from '../src/routes.js';

// Compile the same dashboard components for Node without shipping an SSR runtime.
export async function renderPages(template, base, summaries, details, setHead, directory) {
  await build({
    build: {
      ssr: 'web/main.jsx',
      outDir: 'node_modules/.vite/vietlott-ssr',
      emptyOutDir: true,
      rollupOptions: {output: {entryFileNames: 'app.mjs'}},
    },
  });
  const {App, Header, ResultHero, GameNotes, GameNav} = await import('../node_modules/.vite/vietlott-ssr/app.mjs');
  const counts = Object.fromEntries(Object.entries(summaries).map(([id, d]) => [id, d.windows.at(-1).size]));
  for (const page of routes) {
    const {game, path} = page;
    const data = {...summaries[game], insights: details[game]};
    const $ = load(template);
    // Vite outputs relative asset URLs. The base also scopes downloads and links to a Pages subdirectory.
    $('head').prepend('<base href="../../">');
    setHead($, base, pageMeta(page, base, data));
    $('#root').html(renderToStaticMarkup(createElement(App, {snapshot: {page, data}, counts})));
    $('body > noscript').remove();
    $('#root .update-buttons, #root input[type=search]').remove();
    $('#root main button, #root select').attr('disabled', '');
    $('#directory').html(directory);
    $('#page-footer').html(
      '<footer class="wrap"><span>Dự án nghiên cứu độc lập · Không đại diện cho Vietlott</span><a href="./">Trang chủ</a><a href="sitemap.xml">Sơ đồ trang</a></footer>',
    );
    await mkdir('dist/' + path, {recursive: true});
    await writeFile('dist/' + path + 'index.html', $.html());
  }
  return (game) => {
    const {recent, source} = summaries[game];
    const official = source.official;
    const status = official ? 'Vietlott' : source.pair ? 'Đã khớp giải đặc biệt' : 'Nguồn dự phòng';
    return {
      nav: renderToStaticMarkup(createElement(GameNav, {game, counts})),
      guide: renderToStaticMarkup(createElement(GameNotes, {game, data: summaries[game]})),
      header: renderToStaticMarkup(createElement(Header, {game})),
      hero: renderToStaticMarkup(createElement(ResultHero, {
        game, latest: recent[0], official, status, archive: true, heading: 'Kết quả ' + catalog[game][0],
      })),
    };
  };
}
