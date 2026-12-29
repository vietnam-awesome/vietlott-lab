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

function frequency(game, index) {
  const { start, size, counts } = game.windows[index];
  switchTo('period', String(index));
  el('range').textContent = formatDate(start) + ' – ' + formatDate(game.end) + ' · ' + num(size) + ' kỳ';
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  el('grid').replaceChildren(...counts.map((count, i) => {
    const tile = document.createElement('div');
    const level = Math.round(5 * (count - min) / (max - min || 1));
    tile.className = 'level' + level;
    const label = document.createElement('b');
    label.textContent = pad(i + 1);
    tile.append(label, count + ' lần');
    return tile;
  }));

  const distinct = [...new Set(counts)].sort((a, b) => b - a);
  el('ranking').replaceChildren(...distinct.slice(0, 3).map(count => {
    const line = document.createElement('div');
    const numbers = document.createElement('b');
    numbers.textContent = counts.flatMap((v, i) => v === count ? [pad(i + 1)] : []).join(' · ');
    const times = document.createElement('span');
    times.textContent = count + ' lần';
    line.append(numbers, times);
    return line;
  }));
  el('expected').textContent = 'Nếu quay đều, mỗi số dự kiến xuất hiện ' +
    num(size * 6 / game.pool, 2) + ' lần trong ' + num(size) + ' kỳ.';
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

function show(report, key, index) {
  const game = report[key];
  switchTo('game', key);
  el('last').textContent = '#' + game.latest + ' · ' + formatDate(game.end);
  el('csv').href = 'data/' + key + '.csv';
  const balls = game.bonus == null ? game.main : [...game.main, game.bonus];
  el('balls').replaceChildren(...balls.map((n, i) => {
    const ball = document.createElement('b');
    ball.textContent = pad(n);
    if (i === 6) {
      ball.className = 'bonus';
      ball.title = 'Số đặc biệt';
      ball.setAttribute('aria-label', ball.title + ' ' + n);
    }
    return ball;
  }));
  el('period').replaceChildren(...game.windows.map(({size}, i) => {
    const button = document.createElement('button');
    button.textContent = i === game.windows.length - 1 ? 'Tất cả' : size + ' kỳ';
    button.value = i;
    button.onclick = () => frequency(game, i);
    return button;
  }));
  frequency(game, index);
  study(game.test);
}

async function init() {
  try {
    const res = await fetch('data/report.json');
    if (!res.ok) throw new Error(res.status);
    const report = await res.json();
    show(report, 'power655', 2);
    for (const button of el('game').children) {
      button.onclick = () => show(report, button.value,
        Number(el('period').querySelector('[aria-pressed=true]').value));
    }
    el('status').hidden = true;
    el('content').hidden = false;
  } catch (err) {
    console.error(err);
    el('status').textContent = 'Không tải được báo cáo. Hãy kiểm tra máy chủ và tải lại trang.';
  }
}
init();
