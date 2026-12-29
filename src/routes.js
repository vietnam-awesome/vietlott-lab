import {games} from './catalog.js';

// Paths are relative to the published site root (including any Pages prefix).
export const sections = {
  matrix: [
    'phan-tich',
    'Ma trận',
    'Phân tích tần suất',
    'Tra cứu số lần xuất hiện, số ngày và số kỳ vắng của từng giá trị.',
  ],
  trends: [
    'xu-huong',
    'Xu hướng',
    'Xu hướng',
    'So sánh tần suất giữa hai giai đoạn bằng nhau và xem các giá trị tăng hoặc giảm nhiều nhất.',
  ],
  pairs: [
    'cap-so',
    'Cặp số',
    'Cặp số',
    'Xem những cặp xuất hiện nhiều nhất và mức độ lặp lại giữa các kỳ liên tiếp.',
  ],
  distribution: [
    'phan-bo',
    'Phân bố',
    'Phân bố',
    'Xem phân bố kết quả theo nhóm và số lần xuất hiện trong các kỳ đã ghi nhận.',
  ],
  history: [
    'lich-su',
    'Lịch sử',
    'Lịch sử kết quả',
    'Tra cứu 30 kỳ gần nhất theo mã kỳ, ngày quay và kết quả.',
  ],
  data: [
    'du-lieu',
    'Dữ liệu',
    'Dữ liệu',
    'Tải lịch sử CSV, thống kê và phân tích JSON. Kiểm tra khoảng thời gian, mã kỳ thiếu và nguồn đối chiếu.',
  ],
};
export const analyses = ['matrix', 'trends', 'pairs', 'distribution'];

export const routes = Object.keys(games).flatMap((game) =>
  Object.entries(sections).map(([id, [slug, label, title, detail]]) => {
    const view = analyses.includes(id) ? 'analysis' : id;
    const heading = title + ' ' + games[game][0];
    return {
      game,
      id,
      view,
      label,
      heading,
      section: Math.max(0, analyses.indexOf(id)),
      path: games[game][2] + '/' + slug + '/',
      description: heading + '. ' + detail,
    };
  }),
);
export function routeFor(game, view, section = 0) {
  return routes.find((r) => r.game === game && r.view === view && r.section === section);
}

export function legacyRoute(hash) {
  const [view, game, section] = hash.slice(1).split('/');
  if (!['analysis', 'history', 'data'].includes(view)) return;
  return routeFor(game, view, view === 'analysis' ? Math.max(analyses.indexOf(section), 0) : 0);
}

export function pageMeta(route, base, summary) {
  const {heading, description, path, game} = route;
  const url = base + path;
  const page = {
    '@type': 'WebPage',
    name: heading,
    description,
    url,
    inLanguage: 'vi',
    isPartOf: {'@type': 'WebSite', name: 'Vietlott Lab', url: base},
  };
  const graph = [page];
  if (route.view === 'data') {
    page.mainEntity = {'@id': url + '#dataset'};
    graph.push({
      '@type': 'Dataset',
      '@id': url + '#dataset',
      url,
      name: 'Lịch sử kết quả ' + games[game][0],
      description,
      inLanguage: 'vi',
      ...(summary && {temporalCoverage: summary.windows.at(-1).start + '/' + summary.recent[0].date}),
      isAccessibleForFree: true,
      distribution: [game + '.csv', game + '.json', 'insights-' + game + '.json'].map((file) => ({
        '@type': 'DataDownload',
        encodingFormat: file.endsWith('.csv') ? 'text/csv' : 'application/json',
        contentUrl: base + 'data/' + file,
      })),
    });
  }
  return {title: heading + ' | Vietlott Lab', description, url, graph};
}
