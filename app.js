import {readHistory, statistics, rank, gapBand} from './statistics.mjs';
const el = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const formatDate = iso => iso.split('-').reverse().join('/');
const num = (n, digits = 0) => n.toLocaleString('vi-VN', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
});

function switchTo(group, value) {
  for (const button of el(group).children) {
    button.setAttribute('aria-pressed', String(button.value === value));
  }
}

function study(test) {
  el('method').textContent = 'Số trùng trung bình mỗi kỳ · ' + num(test.trials) +
    ' kỳ kiểm tra từ ' + formatDate(test.start) + ' · Mỗi lần xét ' + test.lookback + ' kỳ trước.';
  const mean = hist => hist.reduce((sum, count, n) => sum + count * n, 0) / test.trials;
  const scores = [
    ['6 số hay ra', mean(test.hits.hot)],
    ['6 số ít ra', mean(test.hits.cold)],
    ['Kỳ vọng ngẫu nhiên', test.random]
  ];
  el('scores').replaceChildren(...scores.map(([title, score]) => {
    const card = document.createElement('div');
    const value = document.createElement('b');
    value.textContent = num(score, 3);
    card.append(title, value);
    return card;
  }));
  const low = test.random - test.margin95;
  const high = test.random + test.margin95;
  const inside = scores.slice(0, 2).every(([, value]) => value >= low && value <= high);
  el('interval').textContent = 'Dải tham chiếu 95% khi quay ngẫu nhiên là ' +
    num(low, 3) + ' – ' + num(high, 3) + ' số trùng/kỳ. ' +
    (inside ? 'Cả hai cách chọn đều nằm trong dải này.' :
      'Có kết quả ngoài dải tham chiếu. Cần kiểm tra thêm trên dữ liệu mới.');
}

function provenance(key, source) {
  const slug = key === 'power655' ? 'power-6-55' : 'mega-6-45';
  el('official').href = 'https://vietlott.vn/vi/san-pham/' + slug + '/ket-qua.html';
  el('verification').textContent = source.matched ? 'Kỳ mới nhất khớp cả hai nguồn' :
    source.official ? 'Kết quả chính thức, chờ đối chiếu' :
      'Dữ liệu dự phòng · ' + num(source.pending) + ' kỳ chờ Vietlott xác nhận';
  if (source.official && source.pending) {
    el('verification').textContent += ' · ' + num(source.pending) + ' kỳ cũ chờ xác nhận';
  }
  const prizes = source.prizes;
  el('prize-panel').hidden = !prizes;
  el('prize-rows').replaceChildren();
  el('gross').textContent = '';
  if (!prizes) return;
  const jackpots = key === 'power655' ? ['Jackpot 1', 'Jackpot 2'] : ['Jackpot'];
  const names = [...jackpots, 'Nhất', 'Nhì', 'Ba'];
  names.forEach((name, i) => {
    const row = el('prize-rows').insertRow();
    row.insertCell().textContent = name;
    row.insertCell().textContent = num(prizes.amounts[i]);
    row.insertCell().textContent = num(prizes.counts[i]);
  });
  el('gross').textContent = 'Tổng thưởng ước tính ' + num(prizes.gross_vnd) + ' đ';
}

function tag(name, text, className = '') {
  const node = document.createElement(name);
  node.textContent = text;
  node.className = className;
  return node;
}

function balls(draw) {
  const items = draw.main.map(n => tag('b', pad(n)));
  if (draw.bonus !== null) {
    const special = tag('b', pad(draw.bonus), 'bonus');
    special.title = 'Số đặc biệt';
    special.setAttribute('aria-label', special.title + ' ' + draw.bonus);
    items.push(special);
  }
  return items;
}

function recent(draws) {
  el('history').replaceChildren(...draws.slice(-10).reverse().map(draw => {
    const row = document.createElement('li');
    const line = tag('div', '', 'history-balls');
    line.append(...balls(draw));
    row.append(tag('span', '#' + draw.id + ' · ' + formatDate(draw.date)), line);
    return row;
  }));
}

const state = {metric: 'days', window: 2, selected: null};
const isGap = () => state.metric === 'days';
const valueText = row => isGap()
  ? (row.days === null ? 'Chưa ra' : num(row.days) + ' ngày')
  : num(row.count) + ' lần';

function selectNumber(number) {
  const row = state.rows[number - 1];
  state.selected = number;
  for (const button of el('grid').children) {
    button.setAttribute('aria-pressed', String(Number(button.value) === number));
  }
  const last = row.date ? formatDate(row.date) : 'Chưa ra';
  const gap = row.days === null ? '—' : num(row.days) + ' ngày · ' + num(row.skipped) + ' kỳ';
  const size = state.game.windows[state.window].size;
  el('selection').replaceChildren(tag('b', pad(row.number), 'chosen'),
    tag('span', 'Lần gần nhất'), tag('strong', last),
    tag('span', 'Vắng mặt'), tag('strong', gap),
    tag('span', 'Trong ' + num(size) + ' kỳ'), tag('strong', num(row.count) + ' lần'));
}

function renderMatrix() {
  const {game, draws, metric, window} = state;
  const {start, size} = game.windows[window];
  const includeBonus = game.bonus !== null && el('bonus').checked;
  const scope = includeBonus ? '6 số chính và số đặc biệt' : '6 số chính';
  const range = isGap() ? 'Tính đến kỳ ' + formatDate(game.end)
    : formatDate(start) + ' – ' + formatDate(game.end) + ' · ' + num(size) + ' kỳ';
  el('range').textContent = range + ' · ' + scope;
  switchTo('metric', metric);
  switchTo('period', String(window));
  el('period').hidden = isGap();
  el('count-key').hidden = isGap();
  el('gap-key').hidden = !isGap();
  el('order').options[1].textContent = isGap() ? 'Lâu nhất trước' : 'Nhiều nhất trước';
  el('matrix-title').textContent = 'Ma trận 01–' + game.pool;
  el('ranking-title').textContent = isGap() ? 'Top 10 lâu chưa ra' : 'Top 10 ra nhiều nhất';
  state.rows = statistics(draws, game.pool, size, includeBonus);
  const ranked = rank(state.rows, metric);
  const max = ranked[0][metric];
  const min = ranked.at(-1)[metric];
  const ordered = el('order').value === 'number' ? state.rows : ranked;
  el('grid').replaceChildren(...ordered.map(row => {
    const level = isGap() ? gapBand(row.days)
      : 'level' + Math.round(5 * (row.count - min) / (max - min || 1));
    const button = tag('button', '', level);
    button.value = row.number;
    button.append(tag('b', pad(row.number)), tag('span', valueText(row)));
    button.title = row.date ? 'Lần gần nhất ' + formatDate(row.date) : 'Chưa xuất hiện';
    button.onclick = () => selectNumber(row.number);
    return button;
  }));
  el('ranking').replaceChildren(...ranked.slice(0, 10).map(row => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const date = row.date ? formatDate(row.date) : '—';
    button.append(tag('b', pad(row.number)), tag('span', date), tag('strong', valueText(row)));
    button.title = 'Lần gần nhất ' + date;
    button.setAttribute('aria-label', 'Số ' + pad(row.number) + ', ' + valueText(row) + ', lần gần nhất ' + date);
    button.onclick = () => {
      selectNumber(row.number);
      el('selection').scrollIntoView({block: 'nearest'});
    };
    item.append(button);
    return item;
  }));
  selectNumber(state.selected ?? ranked[0].number);
}

function show(key, game, draws) {
  Object.assign(state, {game, draws, selected: null});
  switchTo('game', key);
  provenance(key, game.source);
  el('last').textContent = '#' + game.latest + ' · ' + formatDate(game.end);
  el('csv').href = 'data/' + key + '.csv';
  el('balls').replaceChildren(...balls(game));
  el('bonus-control').hidden = el('bonus-note').hidden = game.bonus === null;
  el('grid').style.setProperty('--columns', game.pool / 5);
  el('period').replaceChildren(...game.windows.map(({size}, i) => {
    const button = tag('button', i === game.windows.length - 1 ? 'Tất cả' : size + ' kỳ');
    button.value = i;
    button.onclick = () => {
      state.window = i;
      state.selected = null;
      renderMatrix();
    };
    return button;
  }));
  recent(draws);
  renderMatrix();
  study(game.test);
  el('content').dataset.game = key;
}

async function request(path) {
  const response = await fetch('data/' + path);
  if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
  return response;
}

const cached = new Map();
let requestId = 0;
async function openGame(report, key) {
  const id = ++requestId;
  const game = report[key];
  el('status').textContent = 'Đang tải lịch sử…';
  el('status').hidden = false;
  try {
    if (!cached.has(key)) {
      const csv = await (await request(key + '.csv')).text();
      cached.set(key, readHistory(csv, game));
    }
    if (id !== requestId) return;
    show(key, game, cached.get(key));
    el('status').hidden = true;
    el('content').hidden = false;
  } catch (error) {
    if (id !== requestId) return;
    console.error(error);
    el('status').textContent = 'Không đọc được lịch sử của sản phẩm này. Vui lòng tải lại trang.';
  }
}

async function init() {
  const report = await (await request('report.json')).json();
  for (const button of el('game').children) {
    button.onclick = () => openGame(report, button.value);
  }
  for (const button of el('metric').children) {
    button.onclick = () => {
      state.metric = button.value;
      state.selected = null;
      renderMatrix();
    };
  }
  el('bonus').onchange = () => {
    state.selected = null;
    renderMatrix();
  };
  el('order').onchange = renderMatrix;
  await openGame(report, 'power655');
}

init().catch(error => {
  console.error(error);
  el('status').textContent = 'Không tải được báo cáo. Vui lòng tải lại trang.';
});
