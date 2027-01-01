const kenoAwards = [
  {1:20}, {2:90}, {3:200,2:20}, {4:400,3:50,2:10}, {5:4400,4:150,3:10},
  {6:12500,5:450,4:40,3:10}, {7:40000,6:1200,5:100,4:20,3:10},
  {8:200000,7:5000,6:500,5:50,4:10,0:10},
  {9:800000,8:12000,7:1500,6:150,5:30,4:10,0:10},
  {10:2000000,9:150000,8:7400,7:600,6:80,5:20,0:10},
];
export const awards = {
  power655: [
    ['Jackpot 1', null, '6 số chính'],
    ['Jackpot 2', null, '5 số chính + số đặc biệt'],
    ['Nhất', 40000, '5 số chính, không trùng số đặc biệt'],
    ['Nhì', 500, '4 số chính'],
    ['Ba', 50, '3 số chính'],
  ],
  mega645: [
    ['Jackpot', null, '6 số'], ['Nhất', 10000, '5 số'], ['Nhì', 300, '4 số'], ['Ba', 30, '3 số'],
  ],
  lotto535: [
    ['Độc đắc', null, '5 số chính + số đặc biệt'],
    ['Nhất', 10000, '5 số chính, không trùng số đặc biệt'],
    ['Nhì', 5000, '4 số chính + số đặc biệt'],
    ['Ba', 500, '4 số chính, không trùng số đặc biệt'],
    ['Tư', 100, '3 số chính + số đặc biệt'],
    ['Năm', 30, '3 số chính, không trùng số đặc biệt'],
    ['Khuyến khích', 10, 'Số đặc biệt và từ 0 đến 2 số chính'],
  ],
  max3d: [
    ['Đặc biệt', 1000, '1 trong 2 bộ đặc biệt'],
    ['Nhất', 350, '1 trong 4 bộ giải Nhất'],
    ['Nhì', 210, '1 trong 6 bộ giải Nhì'],
    ['Ba', 100, '1 trong 8 bộ giải Ba'],
  ],
  max3dpro: [
    ['Đặc biệt', 2000000, 'Cả 2 bộ đặc biệt đúng thứ tự'],
    ['Phụ đặc biệt', 400000, 'Cả 2 bộ đặc biệt đảo thứ tự'],
    ['Nhất', 30000, '2 trong 4 bộ giải Nhất'],
    ['Nhì', 10000, '2 trong 6 bộ giải Nhì'],
    ['Ba', 4000, '2 trong 8 bộ giải Ba'],
    ['Tư', 1000, '2 trong 20 bộ của kỳ quay'],
    ['Năm', 100, '1 trong 2 bộ đặc biệt'],
    ['Sáu', 40, '1 trong 18 bộ giải Nhất, Nhì và Ba'],
  ],
  bingo18: [
    ['Số chọn xuất hiện 1 lần', 12, 'Ví dụ chọn 4, kết quả 1 + 4 + 6'],
    ['Số chọn xuất hiện 2 lần', 20, 'Ví dụ chọn 4, kết quả 1 + 4 + 4'],
    ['Số chọn xuất hiện 3 lần', 30, 'Ví dụ chọn 4, kết quả 4 + 4 + 4'],
    ['Chọn đôi · ít nhất 2 lần', 75, 'Chọn đôi 4 thì cả 1 + 4 + 4 và 4 + 4 + 4 đều trúng'],
    ['Bộ ba chỉ định', 1200, 'Cả 3 số đều bằng số đã chọn'],
    ['Bộ ba bất kỳ', 200, 'Cả 3 số giống nhau, không cần chọn trước số nào'],
    ...[1200,400,200,120,80,55,47,44].map((value,i) => [
      `Tổng ${3+i} hoặc ${18-i}`, value, 'Chọn một tổng. Cộng cả 3 số phải đúng tổng đã chọn.',
    ]),
    ['Nhỏ (3–9)', 15, 'Ví dụ 1 + 3 + 4 = 8'],
    ['Hòa (10–11)', 20, 'Ví dụ 2 + 3 + 6 = 11'],
    ['Lớn (12–18)', 15, 'Ví dụ 2 + 6 + 6 = 14'],
  ],
  keno: kenoAwards.flatMap((level, i) => Object.entries(level).reverse().map(([hits, value]) => [
    `Bậc ${i+1} · trùng ${hits} số`, value,
    Number(hits) === 0
      ? `Không số nào trong ${i+1} số đã chọn xuất hiện trong 20 số quay ra`
      : Number(hits) === i+1
        ? `Trùng toàn bộ ${hits} số đã chọn`
        : `Trong ${i+1} số đã chọn, đúng ${hits} số có mặt trong 20 số quay ra`,
  ])),
};

export const examples = {
  power655: '01 02 03 04 05 06', mega645: '01 02 03 04 05 06',
  lotto535: '01 02 03 04 05 + 07', keno: '01 12 23', max3d: '007', max3dpro: '007 123',
  bingo18: 'số 4\nđôi 4\nba 4\nba bất kỳ\ntổng 12\nnhỏ\nhòa\nlớn',
};

function bingoTicket(line, draw) {
  const key = line.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ','d').replace(/\s+/g,' ');
  const total = draw.reduce((a,b) => a+b, 0);
  const match = /^(so|doi|ba|tong) (\d{1,2})$/.exec(key);
  const n = Number(match?.[2]);
  let tier, reason;
  if (match && match[1] !== 'tong' && n >= 1 && n <= 6) {
    const count = draw.filter(v => v === n).length;
    tier = {so: count-1, doi: count>=2 ? 3 : -1, ba: count===3 ? 4 : -1}[match[1]];
    reason = 'Số ' + n + ' xuất hiện ' + count + ' lần';
  } else if (key === 'ba bat ky') {
    tier = new Set(draw).size === 1 ? 5 : -1;
    reason = tier === 5 ? 'Ba số giống nhau' : 'Ba số không giống nhau';
  } else {
    const group = total < 10 ? 14 : total < 12 ? 15 : 16;
    if (match?.[1] === 'tong' && n >= 3 && n <= 18)
      tier = total === n ? 6 + Math.min(n-3,18-n) : -1;
    else if (['nho','hoa','lon'].includes(key))
      tier = ['nho','hoa','lon'][group-14] === key ? group : -1;
    else throw Error('Nhập kiểu chơi như ví dụ, số 1–6 hoặc tổng 3–18.');
    reason = 'Tổng ' + total + ' · ' + awards.bingo18[group][0];
  }
  return {numbers:[line], marks:[tier >= 0 ? 'hit' : ''], tiers:[tier], reason};
}

function triples(game, numbers, draw) {
  const groups = [draw.slice(0,2),draw.slice(2,6),draw.slice(6,12),draw.slice(12)];
  const marks = numbers.map(n => draw.includes(n) ? 'hit' : '');
  if (game === 'max3d') {
    const tiers = groups.flatMap((group,i) => group.filter(v => v === numbers[0]).map(() => i));
    return {numbers, marks, tiers, reason: 'Trùng ' + tiers.length + ' lần'};
  }
  const [a,b] = numbers;
  const pair = group => group.includes(a) && group.includes(b) && (a !== b || group.indexOf(a) !== group.lastIndexOf(a));
  const same = groups.findIndex(pair);
  const tier = same === 0 ? (a === draw[0] ? 0 : 1)
    : same > 0 ? same+1 : pair(draw) ? 5
    : numbers.some(v => groups[0].includes(v)) ? 6 : marks.includes('hit') ? 7 : -1;
  return {numbers, marks, tiers:[tier], reason: awards[game][tier]?.[2] ?? 'Không trùng bộ ba nào',
    uncertain: tier >= 0 && (a === b || numbers.some(v => draw.indexOf(v) !== draw.lastIndexOf(v)))};
}

export function checkTicket(game, line, values) {
  if (!values || values.length !== ({max3d:20,max3dpro:20,keno:20,bingo18:3,lotto535:6,mega645:6,power655:7})[game])
    throw Error('Kỳ này chưa đủ kết quả để dò.');
  const max = game.startsWith('max');
  const draw = max ? values : values.map(Number);
  line = line.trim();
  let result;
  if (game === 'bingo18') result = bingoTicket(line, draw);
  else {
    const lotto = game === 'lotto535';
    if (line.includes('+') && (!lotto || !/^([^+]+)\+\s*\d{1,2}$/.test(line)))
      throw Error('Chỉ dùng dấu + trước số đặc biệt Lotto.');
    const tokens = line.replace('+',' ').split(/[\s,;]+/);
    if (max) {
      if (tokens.length !== (game === 'max3d' ? 1 : 2) || tokens.some(v => !/^\d{3}$/.test(v)))
        throw Error('Giữ đủ 3 chữ số mỗi bộ, ví dụ ' + examples[game]);
      result = triples(game,tokens,draw);
    } else {
      const limit = {power655:55,mega645:45,lotto535:35,keno:80}[game];
      const nums = tokens.map(Number);
      const main = lotto ? nums.slice(0,5) : nums;
      if (game === 'keno' ? nums.length > 10 : nums.length !== 6)
        throw Error('Cần ' + (game === 'keno' ? '1–10 số' : lotto ? '5 số chính và 1 số đặc biệt' : 'đúng 6 số'));
      if (tokens.some(v => !/^\d{1,2}$/.test(v)) || main.some(n => n<1 || n>limit) ||
          new Set(main).size !== main.length || (lotto && (nums[5]<1 || nums[5]>12)))
        throw Error('Chọn số khác nhau từ 01 đến ' + limit + (lotto ? ', số đặc biệt 01–12' : ''));
      const power = game === 'power655';
      const pool = power || lotto ? draw.slice(0,-1) : draw;
      const hits = main.filter(n => pool.includes(n)).length;
      const bonus = lotto ? nums[5] === draw[5] : power && nums.includes(draw[6]);
      const marks = nums.map((n,i) => lotto && i===5 ? (bonus ? 'bonus' : '')
        : pool.includes(n) ? 'hit' : power && draw[6]===n ? 'bonus' : '');
      const tier = lotto ? (hits >= 3 ? (5-hits)*2 + (bonus ? 0 : 1) : bonus ? 6 : -1)
        : power ? (hits===6 ? 0 : hits===5 && bonus ? 1 : hits>=3 ? 7-hits : -1)
        : game === 'mega645' ? (hits>=3 ? 6-hits : -1)
        : awards.keno.findIndex(([label]) => label === 'Bậc ' + nums.length + ' · trùng ' + hits + ' số');
      const reason = (game === 'keno' ? 'Bậc ' + nums.length + ' · ' : '') + 'Trùng ' + hits +
        (power || lotto ? ' số chính' : ' số') + (bonus ? ' và số đặc biệt' : '') +
        (power && bonus && hits<5 ? ' (chỉ xét Jackpot 2 khi trùng 5 số chính)' : '');
      result = {numbers:nums.map(n => String(n).padStart(2,'0')), marks, tiers:[tier], reason};
    }
  }
  const prizes = result.tiers.filter(i => i >= 0).map(i => awards[game][i]);
  const amount = result.uncertain || prizes.some(([,v]) => v == null)
    ? null : prizes.reduce((sum,[,v]) => sum + 1000*v,0);
  return {...result, prizes:prizes.map(([label]) => label), amount};
}
