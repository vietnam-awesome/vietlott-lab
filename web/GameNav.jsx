import React, {useEffect, useState} from 'react';
import {games} from '../src/catalog.js';
import {routeFor} from '../src/routes.js';
import {drawFrequency} from '../src/schedule.js';
import './games.css';

const description = {
  power655: 'Chọn 6 số từ 01 đến 55. Có hai giải Jackpot, trong đó Jackpot 2 tính cả số đặc biệt.',
  mega645: 'Chọn 6 số từ 01 đến 45. Trùng cả 6 số sẽ trúng Jackpot, không xét thứ tự.',
  lotto535: 'Chọn 5 số chính từ 01 đến 35 và 1 số đặc biệt từ 01 đến 12.',
  keno: 'Chọn từ 1 đến 10 số trong khoảng 01–80. Mỗi kỳ quay 20 số khác nhau.',
  bingo18:
    'Trò chơi số nhanh với 3 số từ 1 đến 6, có thể lặp. Tổng từ 3 đến 18. Xác suất trúng tùy cách chơi.',
  max3d: 'Chọn một bộ ba từ 000 đến 999 và dò theo đúng vị trí với 20 bộ số thuộc 4 hạng giải.',
  max3dpro: 'Chọn hai bộ ba từ 000 đến 999. Giải Đặc biệt yêu cầu đúng cả hai bộ theo thứ tự.',
};

export function GameNav({game, view, section, counts}) {
  const [dismissed, dismiss] = useState(false);
  useEffect(() => {
    const close = (event) => {
      if (event.key === 'Escape') dismiss(true);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);
  return (
    <div role="group" className="games" aria-label="Sản phẩm Vietlott">
      {Object.entries(games).map(([id, [label, color, slug]]) => (
        <a
          key={id}
          href={view ? routeFor(id, view, section).path : slug + '.html'}
          aria-current={game === id ? 'page' : undefined}
          aria-label={label}
          aria-describedby={'tip-' + id}
          data-dismissed={dismissed || undefined}
          onMouseEnter={() => dismiss(false)}
          onFocus={() => dismiss(false)}
          onClick={() => dismiss(true)}
        >
          <i style={{background: color}} />
          {label}
          <span role="tooltip" id={'tip-' + id} style={{'--accent': color}}>
            <strong>{label}</strong>
            <span>{description[id]}</span>
            <b>{drawFrequency(id)}</b>
            {counts[id] != null && <small>{counts[id].toLocaleString('vi-VN')} kỳ đã lưu</small>}
          </span>
        </a>
      ))}
    </div>
  );
}
