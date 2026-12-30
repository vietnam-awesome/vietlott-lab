import {bingo, guides} from '../src/game-rules.js';
import {readFile, writeFile} from 'node:fs/promises';
import {load} from 'cheerio';
import {games, repo} from '../src/catalog.js';
import {routes, routeFor} from '../src/routes.js';
import {renderPages} from './render-pages.js';
import {rank} from '../statistics.mjs';

const reference = 'https://github.com/vietvudanh/vietlott-data';
const caution =
  'Thống kê chỉ mô tả kết quả đã ghi nhận. Tần suất trong quá khứ không dự đoán kỳ quay tiếp theo.';
const scope = 'Vietlott Lab là dự án nghiên cứu độc lập, không đại diện cho Vietlott.';
const schedule =
  'Kho thống kê được lên lịch đồng bộ lúc 20:37 mỗi ngày theo giờ Việt Nam (UTC+7). Kết quả trên bảng trực tiếp có thể mới hơn kho.';
const format = (n) => n.toLocaleString('vi-VN');
const date = (value) => value.split('-').reverse().join('/');
const escape = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const rules = {
  power655:
    'Thống kê mặc định tính sáu số chính từ 01 đến 55. Số đặc biệt nằm ở cột bonus. Có thể bật tùy chọn tính thêm số này trên bảng phân tích.',
  mega645: 'Mỗi kỳ có sáu số chính khác nhau từ 01 đến 45. Cột bonus trong CSV để trống.',
  lotto535:
    'Năm số chính nằm trong khoảng 01–35. Số đặc biệt thuộc tập 01–12 riêng và có thể trùng một số chính. Hai nhóm được thống kê riêng.',
  keno: 'Mỗi kỳ có 20 số khác nhau từ 01 đến 80. Một ngày có nhiều kỳ. Dùng mã kỳ để phân biệt các lần quay cùng ngày.',
  bingo18:
    'Tổng điểm bằng tổng ba mặt xúc xắc, từ 3 đến 18. Khi xem từng mặt, mỗi lần lặp trong cùng kỳ đều được tính.',
  max3d:
    'Đọc mỗi bộ ba như chuỗi để giữ số 0 đầu. Các cột n1–n2, n3–n6, n7–n12 và n13–n20 lần lượt là giải đặc biệt, nhất, nhì và ba. Tần suất mặc định tính hai bộ giải đặc biệt.',
};
rules.max3dpro = rules.max3d;

export function siteRoot(value = 'https://vietlott.eplus.dev/') {
  const url = new URL(value);
  if (
    /[?#]/.test(value) ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    !/^\/[a-zA-Z0-9_./-]*$/.test(url.pathname)
  )
    throw new Error('Invalid SITE_URL');
  return url.href.endsWith('/') ? url.href : url.href + '/';
}

function resultText(key, values) {
  const show = (ns) => ns.map((n) => String(n).padStart(2, '0')).join(' ');
  if (key.startsWith('max'))
    return ['Đặc biệt', 'Nhất', 'Nhì', 'Ba']
      .map((tier, i) => tier + ' ' + values.slice(i * (i + 1), (i + 1) * (i + 2)).join(' '))
      .join(' · ');
  if (key === 'bingo18') return values.join(' + ') + ' = ' + bingo(values).total + ' · ' + bingo(values).group;
  if (key === 'power655' || key === 'lotto535')
    return show(values.slice(0, -1)) + ' · Đặc biệt ' + show(values.slice(-1));
  return show(values);
}

function provenance(source) {
  if (source.matched) return 'Kỳ này khớp cả Vietlott và nguồn đối chiếu.';
  if (source.official) return 'Kỳ này lấy từ Vietlott và chưa khớp đủ hai nguồn.';
  if (source.pair) return 'Chỉ cặp đặc biệt của kỳ này đã được đối chiếu với Vietlott.';
  return 'Kỳ này lấy từ nguồn dự phòng, đang chờ xác nhận từ Vietlott.';
}

export function describe(key, summary, base) {
  const [name, , slug] = games[key];
  const {size: count, start} = summary.windows.at(-1);
  const last = summary.recent[0];
  const i = summary.windows.findIndex((w) => w.size === 100);
  const window = i < 0 ? summary.windows.length - 1 : i;
  const series = summary.series[0];
  const size = summary.windows[window].size;
  const ranked = rank(
    series.rows.map((r) => ({number: r.number, count: r.counts[window]})),
    'count',
  )
    .filter((r) => r.count > 0)
    .map((r) => ({...r, label: String(r.number).padStart(key.startsWith('max') ? 3 : 2, '0')}));
  const leaders = ranked.filter((r) => r.count === ranked[0].count);
  const leading = leaders
    .slice(0, 5)
    .map((r) => r.label)
    .join(', ');
  const lead =
    (leaders.length > 5
      ? 'Có ' + leaders.length + ' giá trị đồng hạng, gồm ' + leading + ' và các giá trị khác'
      : leading) +
    (leaders.length > 1 ? ' cùng xuất hiện ' : ' xuất hiện ') +
    ranked[0].count +
    ' lần.';
  const gap = summary.missing
    ? 'Thiếu ' + format(summary.missing) + ' mã kỳ trong khoảng đã thu thập. Các kỳ thiếu không được tính.'
    : 'Các mã kỳ liên tục trong khoảng đã thu thập.';
  const recent = summary.recent
    .slice(0, 10)
    .map((d) => ({id: d.id, date: d.date, text: resultText(key, d.values)}));
  const coverage = format(count) + ' kỳ từ ' + date(start) + ' đến ' + date(last.date) + '. ' + gap;
  const questions = [
    [
      'Kết quả ' + name + ' kỳ #' + last.id + ' trong kho là gì?',
      date(last.date) + ' · ' + recent[0].text + '. ' + provenance(summary.source),
    ],
    ['Giá trị nào xuất hiện nhiều nhất trong ' + size + ' kỳ gần nhất?', series.label + ' · ' + lead],
    ['Đọc kết quả ' + name + ' như thế nào?', rules[key]],
    ['Kho có bao nhiêu kỳ?', coverage],
    ['Khi nào có kết quả mới?', schedule],
  ];
  const url = base + slug + '.html';
  const data = {
    key,
    name,
    url,
    pages: Object.fromEntries(routes.filter((r) => r.game === key).map((r) => [r.id, base + r.path])),
    markdown: base + slug + '.md',
    from: start,
    through: last.date,
    draws: count,
    missing: summary.missing,
    lastDraw: last,
    source: summary.source.official ? 'vietlott' : summary.source.pair ? 'partial' : 'reference',
    matched: summary.source.matched,
    official: 'https://vietlott.vn/vi/san-pham/' + slug + '/ket-qua.html',
    csv: base + 'data/' + key + '.csv',
    summary: base + 'data/' + key + '.json',
    insights: base + 'data/insights-' + key + '.json',
  };
  const title = 'Kết quả ' + name + ' và thống kê tần suất | Vietlott Lab';
  const description =
    'Tra cứu kết quả ' +
    name +
    ' đến kỳ #' +
    last.id +
    ' ngày ' +
    date(last.date) +
    '. Xem ' +
    format(count) +
    ' kỳ đã ghi nhận, tần suất ' +
    size +
    ' kỳ và tải CSV.';
  return {
    data,
    slug,
    title,
    description,
    questions,
    coverage,
    recent,
    ranked: ranked.slice(0, 10),
    size,
    group: series.label,
  };
}

function dataset({data: d, description, coverage}) {
  return {
    '@type': 'Dataset',
    '@id': d.pages.data + '#dataset',
    url: d.pages.data,
    name: 'Lịch sử kết quả ' + d.name,
    description: description + ' ' + coverage,
    inLanguage: 'vi',
    temporalCoverage: d.from + '/' + d.through,
    isAccessibleForFree: true,
    isBasedOn: [d.official, reference],
    creator: {'@type': 'Organization', name: 'Vietlott Lab', url: repo},
    distribution: [
      {'@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: d.csv},
      {
        '@type': 'DataDownload',
        name: 'Thống kê và các kỳ gần nhất',
        encodingFormat: 'application/json',
        contentUrl: d.summary,
      },
      {
        '@type': 'DataDownload',
        name: 'Phân tích theo giai đoạn',
        encodingFormat: 'application/json',
        contentUrl: d.insights,
      },
    ],
  };
}

function setHead($, base, {title, description, url, markdown, graph}) {
  $('title').text(title);
  $('meta[name="description"]').attr('content', description);
  const add = (tag, attrs) => $('head').append($('<' + tag + '>').attr(attrs));
  add('link', {rel: 'canonical', href: url});
  if (markdown) add('link', {rel: 'alternate', type: 'text/markdown', href: markdown});
  add('link', {rel: 'describedby', type: 'text/plain', href: base + 'llms.txt'});
  add('link', {rel: 'sitemap', type: 'application/xml', href: base + 'sitemap.xml'});
  add('meta', {name: 'robots', content: 'index,follow,max-image-preview:large'});
  const image = base + 'share.jpg';
  for (const [key, value] of Object.entries({
    title,
    description,
    url,
    type: 'website',
    site_name: 'Vietlott Lab',
    locale: 'vi_VN',
    image,
    'image:width': '1200',
    'image:height': '630',
    'image:alt': 'Vietlott Lab · Phân tích kết quả 7 sản phẩm',
  })) {
    add('meta', {property: 'og:' + key, content: value});
  }
  for (const [key, value] of Object.entries({card: 'summary_large_image', title, description, image})) {
    add('meta', {name: 'twitter:' + key, content: value});
  }
  const json = JSON.stringify({'@context': 'https://schema.org', '@graph': graph}).replaceAll('<', '\\u003c');
  $('head').append('<script type="application/ld+json">' + json + '</script>');
}

const nav = (pages) =>
  '<nav class="games" aria-label="Kho kết quả">' +
  pages
    .map(
      ({slug, data: d}) =>
        '<a href="' + slug + '.html"><i style="background:' + games[d.key][1] + '"></i>' + d.name + '</a>',
    )
    .join('') +
  '</nav>';

function directory(pages) {
  const cards = pages
    .map(
      ({slug, data: d}) => `<a href="${slug}.html">
    <strong>${d.name}</strong>
    <span>#${d.lastDraw.id} · ${date(d.through)}</span><small>${format(d.draws)} kỳ đã ghi nhận</small>
  </a>`,
    )
    .join('');
  return `<section class="wrap archive-index" aria-labelledby="archive-title">
    <h2 id="archive-title">Kho kết quả Vietlott</h2>
    <p class="subtitle">${schedule}</p>
    <div class="archive-grid">${cards}</div>
    <p class="archive-links"><a href="data/catalog.json">Danh mục JSON</a>
    <a href="sitemap.xml">Sitemap</a><a href="index.md">Markdown</a><a href="llms.txt">llms.txt</a><a href="agents.md">Hướng dẫn cho AI</a></p>
    <noscript><p>${scope} ${caution}</p></noscript>
  </section>`;
}

function productBody(page, pages, {header, hero}) {
  const {data: d, questions, size, group, ranked, recent} = page;
  const resultHTML = (text) =>
    d.key.startsWith('max') ? escape(text).replaceAll(' · ', '<br>') : escape(text);
  const history = recent
    .map(
      (row) => `<li><div><b>#${row.id}</b><time datetime="${row.date}">${date(row.date)}</time></div>
    <span>${resultHTML(row.text)}</span></li>`,
    )
    .join('');
  const chart = ranked
    .map(
      (r) => `<li class="bar"><b>${r.label}</b>
    <span><i style="width:${(100 * r.count) / ranked[0].count}%"></i></span><strong>${r.count} lần</strong></li>`,
    )
    .join('');
  return `${header}
  <main class="wrap archive">
    ${nav(pages)}
    ${hero}
    <details class="play-guide"><summary>Cách chơi ${escape(d.name)}</summary>
      ${guides[d.key].map(line => '<p>' + escape(line) + '</p>').join('')}
    </details>
    <div class="archive-links"><a class="download" href="data/${d.key}.csv" download>Tải CSV · ${format(d.draws)} kỳ</a>
      <a href="data/${d.key}.json">Thống kê JSON</a><a href="data/insights-${d.key}.json">Phân tích JSON</a>
      <a href="${page.slug}.md">Markdown</a>
      <a href="${routeFor(d.key, 'data').path}">Dữ liệu và nguồn</a></div>
    <div class="panels"><section class="panel"><h2>${recent.length} kỳ gần nhất trong kho</h2>
      <p class="subtitle">${escape(page.coverage)}</p><ol class="archive-rows">${history}</ol>
    </section>
    <section class="panel ranking"><h2>Tần suất trong ${size} kỳ</h2>
      <p class="subtitle">${group} · Đến kỳ #${d.lastDraw.id}</p><ol>${chart}</ol>
      <a href="${routeFor(d.key, 'analysis', 1).path}">So sánh hai giai đoạn</a>
    </section></div>
    <section class="panel faq"><h2>Câu hỏi thường gặp về ${d.name}</h2>
      ${questions.map(([q, a]) => '<h3>' + escape(q) + '</h3><p>' + escape(a) + '</p>').join('')}
      <p>${caution}</p>
      <p>Nguồn chính là <a href="${d.official}">Vietlott</a>. Kho <a href="${reference}">vietlott-data</a> cung cấp lịch sử, đối chiếu và dự phòng.</p>
    </section>
  </main>
  <footer class="wrap"><span>${scope}</span><a href="./">Trang chủ</a><a href="llms.txt">llms.txt</a></footer>`;
}

function markdownPage(page) {
  const {data: d, questions, ranked, recent, size, group} = page;
  return (
    [
      `# Kết quả ${d.name}`,
      `[Trang gốc](${d.url}) · ${scope}`,
      ...questions.map(([q, a]) => '## ' + q + '\n\n' + a),
      '## Tần suất trong ' + size + ' kỳ · ' + group,
      ranked.map((r) => '- ' + r.label + ' — ' + r.count + ' lần').join('\n'),
      '## Kết quả gần đây trong kho',
      recent.map((r) => '- #' + r.id + ' · ' + r.date + ' · ' + r.text).join('\n'),
      caution,
      '## Các trang tra cứu',
      routes
        .filter((r) => r.game === d.key)
        .map((r) => '- [' + r.heading + '](' + d.pages[r.id] + ')')
        .join('\n'),
      '## Nguồn và tệp dữ liệu',
      `- [Vietlott](${d.official})\n- [Nguồn lịch sử và đối chiếu](${reference})\n- [CSV](${d.csv})\n- [Thống kê JSON](${d.summary})\n- [Phân tích JSON](${d.insights})`,
    ].join('\n\n') + '\n'
  );
}

function agentGuide(base) {
  return `# Dùng dữ liệu Vietlott Lab

${scope} ${schedule}

## Đọc và trích dẫn

- Bắt đầu với [danh mục máy đọc được](${base}data/catalog.json). Mỗi sản phẩm có trang HTML, bản Markdown, CSV, JSON thống kê và JSON phân tích. Trường pages liệt kê các trang theo chủ đề, trong đó pages.data dẫn đến trang tải dữ liệu.
- Trích dẫn URL của sản phẩm và ghi rõ tên sản phẩm, mã kỳ, ngày tại Việt Nam, phạm vi thống kê và nguồn xác nhận. Khi so sánh, kiểm tra mã kỳ cuối của các tệp khớp nhau.
- Khi cần kết quả hiện tại, kiểm tra liên kết Vietlott của sản phẩm. Nếu chưa xác nhận được, nêu rõ mốc cuối trong kho. Không suy đoán kết quả đang quay.
- Các mã kỳ là chuỗi. Giữ nguyên số 0 đầu, kể cả bộ ba Max 3D. Nhiều kỳ có thể cùng ngày. Không điền số 0 cho kỳ bị thiếu. Chỉ so sánh hai kỳ liên tiếp khi mã cách nhau đúng một đơn vị.
- Với các tệp CSV có cột source, vn là Vietlott, ref là nguồn phụ, both là cả hai nguồn khớp và ref+pair chỉ xác nhận cặp đặc biệt. Với Power và Mega, xem trạng thái đối chiếu kỳ cuối trong JSON.
- Trong JSON thống kê, recent xếp kỳ mới nhất trước. Mỗi phần tử trong series là một nhóm số riêng. Chỉ số của counts khớp với thứ tự của windows. Thuộc tính missing đếm mã thiếu giữa mã đầu và mã cuối.
- Trường benchmark là mô phỏng trên lịch sử, mỗi hạng dùng một bộ và cùng tập kỳ đích. Khi trích dẫn, nêu cỡ mẫu n, khoảng from–to và phương pháp. Trường forecasts chứa bản dự đoán trước giờ quay, chỉ đối chiếu bản có xác nhận công bố đúng hạn. Điểm xếp hạng không biểu thị xác suất trúng.
- ${caution}

## Tài liệu

- [Danh mục Markdown](${base}index.md)
- [Chỉ mục cho mô hình ngôn ngữ](${base}llms.txt)
- [Phương pháp và giới hạn](${repo}#readme)
- [Nguồn đối chiếu](${reference})
`;
}

export async function publishDiscovery(summaries, details) {
  const base = siteRoot(process.env.SITE_URL);
  const write = (file, value) => writeFile('dist/' + file, value);
  const template = await readFile('dist/index.html', 'utf8');
  const pages = Object.keys(games).map((key) => describe(key, summaries[key], base));
  const datasets = pages.map(dataset);
  const home = load(template);
  const title = 'Kết quả và thống kê 7 sản phẩm Vietlott | Vietlott Lab';
  const description = home('meta[name="description"]').attr('content');
  setHead(home, base, {
    title,
    description,
    url: base,
    markdown: base + 'index.md',
    graph: [
      {'@type': 'WebSite', name: 'Vietlott Lab', url: base, inLanguage: 'vi', description},
      {'@type': 'DataCatalog', name: 'Kho kết quả Vietlott Lab', url: base, description, dataset: datasets},
    ],
  });
  home('#directory').html(directory(pages));
  await write('index.html', home.html());
  const archiveLayout = await renderPages(template, base, summaries, details, setHead, directory(pages));
  for (const [index, page] of pages.entries()) {
    const $ = load(template);
    $('script[type="module"]').remove();
    $('body').addClass('archive-page').html(productBody(page, pages, archiveLayout(page.data.key)));
    $('.games a').eq(index).attr('aria-current', 'page');
    setHead($, base, {
      ...page,
      url: page.data.url,
      markdown: page.data.markdown,
      graph: [
        datasets[index],
        {
          '@type': 'FAQPage',
          url: page.data.url,
          inLanguage: 'vi',
          mainEntity: page.questions.map(([name, text]) => ({
            '@type': 'Question',
            name,
            acceptedAnswer: {'@type': 'Answer', text},
          })),
        },
      ],
    });
    await write(page.slug + '.html', $.html());
    await write(page.slug + '.md', markdownPage(page));
  }

  const entries = pages.map((p) => p.data);
  const links = entries
    .map(
      (d) => `- [${d.name}](${d.markdown}) — ${format(d.draws)} kỳ đến #${d.lastDraw.id} ngày ${d.through}`,
    )
    .join('\n');
  const intro = `# Vietlott Lab

> Kho kết quả và phân tích bảy sản phẩm Vietlott tại Việt Nam.

${scope} ${schedule} ${caution}

## Sản phẩm

${links}
`;
  const llms =
    intro +
    `
## Dữ liệu và phương pháp

- [Hướng dẫn đọc và trích dẫn](${base}agents.md)
- [Danh mục dữ liệu JSON](${base}data/catalog.json)
- [Tổng quan](${base}index.md)
- [Tổng hợp bảy sản phẩm](${base}llms-full.txt)

## Optional

- [Mã nguồn và kiểm thử](${repo})
- [Nguồn đối chiếu và dự phòng](${reference})
`;
  await write(
    'data/catalog.json',
    JSON.stringify(
      {version: 1, site: base, timezone: 'Asia/Ho_Chi_Minh', reference, products: entries},
      null,
      2,
    ) + '\n',
  );
  await write(
    'index.md',
    intro + '\n[Trang chủ](' + base + ') · [Cách đọc dữ liệu](' + base + 'agents.md)\n',
  );
  await write('agents.md', agentGuide(base));
  await write('llms.txt', llms);
  await write('llms-full.txt', [intro, agentGuide(base), ...pages.map(markdownPage)].join('\n---\n\n'));
  await write('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + base + 'sitemap.xml\n');
  const locations = [base, ...entries.map((d) => d.url), ...routes.map((r) => base + r.path)];
  await write(
    'sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      locations.map((url) => '  <url><loc>' + escape(url) + '</loc></url>').join('\n') +
      '\n</urlset>\n',
  );
}
