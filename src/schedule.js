// Vietnam is UTC+7 year-round. These are draw times, not ticket sales cutoffs.
// Only the official feed can associate a future time with a draw ID.
const minute = 60000;
const day = 1440 * minute;
const offset = 420 * minute;
const fast = {
  bingo18: {first: 365, last: 1313, step: 6},
  keno: {first: 368, last: 1312, step: 8},
};
const weekdays = {
  mega645: [0, 3, 5],
  power655: [2, 4, 6],
  max3d: [1, 3, 5],
  max3dpro: [2, 4, 6],
};

export function nextSlot(game, now) {
  const start = Math.floor((now + offset) / day) * day - offset;
  const plan = fast[game];
  if (plan) {
    const first = start + plan.first * minute;
    const step = plan.step * minute;
    const next = first + Math.max(0, Math.floor((now - first) / step) + 1) * step;
    return next <= start + plan.last * minute ? next : first + day;
  }
  for (let i = 0; i <= 7; i++) {
    const midnight = start + i * day;
    const weekday = new Date(midnight + offset).getUTCDay();
    if (game !== 'lotto535' && !weekdays[game]?.includes(weekday)) continue;
    for (const hour of game === 'lotto535' ? [13, 21] : [18]) {
      const at = midnight + hour * 60 * minute;
      if (at > now) return at;
    }
  }
  throw Error('Unknown schedule');
}

export function drawTime(at) {
  const iso = new Date(at + offset).toISOString();
  return iso.slice(11,16) + ' ngày ' + iso.slice(8,10) + '/' + iso.slice(5,7);
}

export function drawFrequency(game) {
  const plan = fast[game];
  if (plan) {
    const draws = Math.floor((plan.last - plan.first) / plan.step) + 1;
    return plan.step + ' phút/kỳ · ' + draws + ' kỳ/ngày';
  }
  if (game === 'lotto535') return '13:00 và 21:00 · 2 kỳ/ngày';
  const days = [...weekdays[game]].sort((a,b) => (a || 7) - (b || 7));
  return '18:00 · ' + days.map(day => day ? 'T' + (day + 1) : 'CN').join(', ') + ' · ' + days.length + ' kỳ/tuần';
}
