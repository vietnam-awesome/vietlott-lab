import {ChartNoAxesColumn} from 'lucide-react';
import React from 'react';
import './benchmark.css';

const labels = {
  v5: 'Top 1',
  second: 'Top 2',
  third: 'Top 3',
  v4: 'Giảm dần',
  v3: 'Ưu tiên 10 kỳ',
  flat: 'Tần suất 30 kỳ',
  random: 'Ngẫu nhiên',
};
const percent = (value) =>
  value.toLocaleString('vi-VN', {style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2});
const rate = (row) => row.hits / row.count;
const fullRate = (n) => (n > 0 && n < 0.0001 ? '<0,01%' : percent(n));

export function Explanation({game, choice}) {
  const label =
    game === 'bingo18'
      ? 'Bộ ' + choice.picks.join('–')
      : game.startsWith('max')
        ? 'Bộ ' + choice.leader + (choice.position ? ' ở vị trí ' + choice.position : '')
        : 'Số ' + choice.leader.padStart(2, '0');
  return (
    <div className="pick-reason">
      <strong>{choice.score.toLocaleString('vi-VN', {maximumFractionDigits: 3})} điểm</strong>
      <span>
        {choice.last
          ? label + ' xuất hiện ' + choice.occurrences + ' lần trong 30 kỳ, gần nhất ở #' + choice.last + '.'
          : label + ' chưa xuất hiện trong 30 kỳ.'}
      </span>
    </div>
  );
}

export function benchmarkItem({game, report, unit, rank}) {
  const {n, from, to, skipped, rows} = report;
  const active = ['v5', 'second', 'third'][rank];
  const difference = (rate(rows[active]) - rate(rows.random)) * 100;
  const delta = difference.toLocaleString('vi-VN', {signDisplay: 'exceptZero', maximumFractionDigits: 2});
  const bingo = game === 'bingo18';
  const bonus = game === 'power655' || game === 'lotto535';
  return {
    id: 'simulation',
    icon: <ChartNoAxesColumn size={18} />,
    title: (
      <>
        Mô phỏng {n.toLocaleString('vi-VN')} kỳ{' '}
        <span>
          Top {rank + 1} · {percent(rate(rows[active]))}
        </span>
      </>
    ),
    description: (
      <>
        <div className="benchmark-intro">
          Từ #{from} đến #{to} · Mỗi dự đoán dùng 30 kỳ liền trước.
          {skipped > 0 && ' Bỏ qua ' + skipped + ' kỳ thiếu dữ liệu đầu vào.'} Mô phỏng dùng công thức hiện tại cho Top 1–3. Điểm công bố thực tế được tính
          riêng ở mục Đối chiếu.
        </div>
        <div className="benchmark-delta">
          Top {rank + 1} so với chọn ngẫu nhiên <strong>{delta} điểm phần trăm</strong>
        </div>
        <table>
          <caption>Tỷ lệ trùng {unit} và tỷ lệ khớp toàn bộ</caption>
          <thead>
            <tr>
              <th>Phương pháp</th>
              <th>Trùng {unit}</th>
              <th>Đủ bộ</th>
              {bingo && <th>Đúng tổng</th>}
              {bonus && <th>Đặc biệt</th>}
            </tr>
          </thead>
          <tbody>
            {Object.entries(labels).map(([key, label]) => {
              const row = rows[key];
              return (
                <tr key={key} data-model={key} aria-current={key === active ? 'true' : undefined}>
                  <th scope="row">{label}</th>
                  <td>{percent(rate(row))}</td>
                  <td>
                    {fullRate(row.full / n)}
                    {key !== 'random' && (
                      <small>
                        {row.full}/{n}
                      </small>
                    )}
                  </td>
                  {bingo && <td>{percent(row.sum / n)}</td>}
                  {bonus && <td>{percent(row.bonus / n)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        <small>
          Đủ bộ là tỷ lệ kỳ khớp tất cả giá trị{bonus ? ' kể cả số đặc biệt' : ''}. Ngẫu nhiên là kỳ vọng khi
          chọn đều theo luật từng trò{bingo ? ', tính trên 216 cách gieo ba mặt' : ''}. Mỗi hàng dùng một bộ
          mỗi kỳ.
        </small>
        <small>
          Giảm dần dùng trọng số giảm một nửa sau mỗi 5 kỳ. Ưu tiên 10 kỳ kết hợp 10 kỳ gần nhất với trọng số 60% và 30 kỳ với 40%. Tần suất 30 kỳ cho mọi kỳ trọng số bằng
          nhau. Chênh lệch trong quá khứ có thể do ngẫu nhiên.
        </small>
      </>
    ),
  };
}
