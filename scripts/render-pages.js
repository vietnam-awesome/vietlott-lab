import {build} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {mkdir, writeFile} from 'node:fs/promises';
import {load} from 'cheerio';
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
  const {App} = await import('../node_modules/.vite/vietlott-ssr/app.mjs');
  for (const page of routes) {
    const {game, path} = page;
    const data = {...summaries[game], insights: details[game]};
    const $ = load(template);
    // Vite outputs relative asset URLs. The base also scopes downloads and links to a Pages subdirectory.
    $('head').prepend('<base href="../../">');
    setHead($, base, pageMeta(page, base, data));
    $('#root').html(renderToStaticMarkup(createElement(App, {snapshot: {page, data}})));
    $('body > noscript').remove();
    $('#root .update-buttons, #root input[type=search]').remove();
    $('#root button, #root select').attr('disabled', '');
    $('#directory').html(directory);
    $('#page-footer').html(
      '<footer class="wrap"><span>Dự án nghiên cứu độc lập · Không đại diện cho Vietlott</span><a href="./">Trang chủ</a><a href="sitemap.xml">Sơ đồ trang</a></footer>',
    );
    await mkdir('dist/' + path, {recursive: true});
    await writeFile('dist/' + path + 'index.html', $.html());
  }
}
