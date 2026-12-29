import React, {useEffect, useState} from 'react';
import {
  ArrowRight,
  ChartColumn,
  ChartNoAxesCombined,
  Repeat2,
  TrendingUp,
  TrendingDown,
  Layers,
  Hash,
  Info,
} from 'lucide-react';
import './insights.css';

const fmt = (n) => n.toLocaleString('vi-VN');
const signed = (n) => (n > 0 ? '+' : '') + fmt(n);
const interval = (pair) => '#' + pair.join(' – #');
const cache = new WeakMap();

function Bars({items, unit = 'kỳ'}) {
  const highest = Math.max(1, ...items.map(([, count]) => count));
  return (
    <div className="count-bars">
      {items.map(([key, count]) => (
        <div key={key}>
          <span>{key}</span>
          <span className="track">
            <i style={{width: (100 * count) / highest + '%'}} />
          </span>
          <strong>
            {fmt(count)} {unit}
          </strong>
        </div>
      ))}
    </div>
  );
}

function Changes({compare, rows, label, focus, pick}) {
  if (!compare) return <p>Chưa đủ hai kỳ để so sánh.</p>;
  const changes = compare.changes.map(([before, after], i) => ({
    row: rows[i],
    before,
    after,
    delta: after - before,
  }));
  const active = changes.find((c) => c.row.number === focus.number);
  const scale = Math.max(1, ...changes.map((c) => Math.abs(c.delta)));
  return (
    <>
      <section className="panel comparison">
        <div className="heading">
          <h2>
            <ChartNoAxesCombined />
            So sánh tần suất
          </h2>
          <label>
            Tra số{' '}
            <select
              aria-label="Tra số"
              value={focus.number}
              onChange={(e) => pick(rows.find((r) => r.number === +e.target.value))}
            >
              {rows.map((r) => (
                <option value={r.number} key={r.number}>
                  {label(r.number)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="subtitle">
          Hai giai đoạn, mỗi giai đoạn {fmt(compare.n)} kỳ.
          {compare.split && ' Kho không đủ hai khoảng như đã chọn nên dùng hai nửa lịch sử.'}
          {compare.omitted === 1 && ' Bỏ một kỳ ở chính giữa để hai nhóm bằng nhau.'}
        </p>
        <div className="compare-values" aria-live="polite">
          <b className="number-chip">{label(focus.number)}</b>
          <div>
            <span>Trước · {interval(compare.first)}</span>
            <b>{fmt(active.before)} lần</b>
          </div>
          <ArrowRight size={19} />
          <div>
            <span>Sau · {interval(compare.last)}</span>
            <b>{fmt(active.after)} lần</b>
          </div>
          <div>
            <span>Thay đổi</span>
            <b className={active.delta > 0 ? 'up' : active.delta < 0 ? 'down' : ''}>
              {signed(active.delta)} lần
            </b>
          </div>
        </div>
      </section>
      <div className="insight-columns">
        {[1, -1].map((sign) => {
          const rising = sign === 1;
          const top = changes
            .filter((c) => c.delta * sign > 0)
            .sort((a, b) => (b.delta - a.delta) * sign || a.row.number - b.row.number)
            .slice(0, 8);
          return (
            <section className={'panel change-list ' + (rising ? 'up' : 'down')} key={sign}>
              <h2>
                {rising ? <TrendingUp /> : <TrendingDown />}
                {rising ? 'Tăng nhiều nhất' : 'Giảm nhiều nhất'}
              </h2>
              <p className="subtitle">Số lần xuất hiện trước và sau</p>
              {!top.length && <p>Không có số nào {rising ? 'tăng' : 'giảm'} trong khoảng này.</p>}
              {top.map(({row, before, after, delta}) => (
                <button key={row.number} aria-pressed={focus.number === row.number} onClick={() => pick(row)}>
                  <b className="number-chip">{label(row.number)}</b>
                  <span>
                    {fmt(before)} → {fmt(after)}
                  </span>
                  <span className="track">
                    <i style={{width: (Math.abs(delta) * 100) / scale + '%'}} />
                  </span>
                  <strong>{signed(delta)}</strong>
                </button>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}

function Pairs({info, label}) {
  const {top, adjacent, repeats, slotCount, size, distinctPairs} = info;
  const single = slotCount === 1;
  const high = top[0]?.[2] ?? 1;
  const gaps = size - 1 - adjacent;
  return (
    <div className="insight-columns">
      <section className="panel pair-list">
        <h2>
          <Layers />
          {single ? 'Chuyển tiếp giữa hai kỳ' : 'Cặp số cùng xuất hiện'}
        </h2>
        <p className="subtitle">
          {fmt(distinctPairs)} cặp khác nhau ·{' '}
          {single ? 'Đọc từ kỳ trước đến kỳ sau' : 'Mỗi cặp chỉ tính một lần mỗi kỳ'}
        </p>
        {top.map(([a, b, count]) => (
          <div key={a + '-' + b}>
            <b className="number-chip">{label(a)}</b>
            {single && <ArrowRight size={14} />}
            <b className="number-chip">{label(b)}</b>
            <span className="track">
              <i style={{width: (100 * count) / high + '%'}} />
            </span>
            <strong>
              {fmt(count)} {single ? 'lần' : 'kỳ'}
            </strong>
          </div>
        ))}
        {top.length === 0 && <p>Chưa có cặp nào trong khoảng này.</p>}
        {distinctPairs > 10 && (
          <p className="note">Hiển thị 10 cặp đứng đầu. Nếu bằng nhau, ưu tiên cặp có giá trị nhỏ hơn.</p>
        )}
      </section>
      <section className="panel">
        <h2>
          <Repeat2 />
          Lặp lại từ kỳ trước
        </h2>
        <p className="subtitle">Đối chiếu {fmt(adjacent)} cặp kỳ có mã liên tiếp</p>
        {adjacent > 0 && (
          <>
            <div className="repeat-stat">
              <b>
                {fmt(adjacent - repeats[0])} / {fmt(adjacent)}
              </b>{' '}
              cặp kỳ có ít nhất một giá trị chung
            </div>
            <Bars
              items={repeats
                .map((n, i) => [i === 0 ? 'Không trùng' : 'Trùng ' + i + ' số', n])
                .filter(([, n]) => n)}
              unit="lần"
            />
          </>
        )}
        {gaps > 0 && (
          <p className="note">
            <Info size={16} />
            Bỏ qua {fmt(gaps)} khoảng đứt mã kỳ.
          </p>
        )}
        <p className="note">
          Mỗi giá trị chung chỉ tính một lần, kể cả khi xuất hiện nhiều lần trong cùng kỳ.
        </p>
      </section>
    </div>
  );
}

// Fixed, non-overlapping integer bins, including empty ranges.
function groupTotals(totals) {
  const keys = Object.keys(totals).map(Number);
  const low = Math.min(...keys),
    high = Math.max(...keys);
  const span = high - low + 1;
  const step = span <= 18 ? 1 : Math.ceil(span / 10);
  const items = [];
  for (let start = low; start <= high; start += step) {
    const end = Math.min(start + step - 1, high);
    let count = 0;
    for (let i = start; i <= end; i++) count += totals[i] ?? 0;
    items.push([start === end ? fmt(start) : fmt(start) + ' – ' + fmt(end), count]);
  }
  return items;
}

function Shapes({values, digits}) {
  return (
    <section className="panel">
      <h2>
        <Layers />
        {digits ? 'Chữ số trùng nhau' : 'Các mặt trùng nhau'}
      </h2>
      <p className="subtitle">
        {digits ? 'Tính trên từng bộ ba trong nhóm giải đã chọn' : 'Tính trên ba mặt của mỗi kỳ'}
      </p>
      <Bars
        items={['Ba khác nhau', 'Hai giống nhau', 'Ba giống nhau'].map((t, i) => [t, values[i]])}
        unit={digits ? 'bộ' : 'kỳ'}
      />
    </section>
  );
}

function Distribution({info, game}) {
  const {digits, even, totals, shapes} = info.distribution;
  if (digits) {
    const high = Math.max(1, ...digits.flat());
    return (
      <div className="insight-columns">
        <section className="panel digit-map">
          <h2>
            <Hash />
            Chữ số theo vị trí
          </h2>
          <p className="subtitle">{fmt(info.size * info.slotCount)} bộ ba · Tính cả chữ số 0 đứng đầu</p>
          <table>
            <thead>
              <tr>
                <th>Chữ số</th>
                <th>Trăm</th>
                <th>Chục</th>
                <th>Đơn vị</th>
              </tr>
            </thead>
            <tbody>
              {digits[0].map((_, d) => (
                <tr key={d}>
                  <th scope="row">{d}</th>
                  {digits.map((pos, i) => (
                    <td key={i} className={'c' + Math.round((5 * pos[d]) / high)}>
                      {fmt(pos[d])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <Shapes values={shapes} digits />
      </div>
    );
  }
  const single = info.slotCount === 1;
  const bingo = game === 'bingo18';
  return (
    <div className="insight-columns">
      <section className="panel">
        <h2>
          <ChartColumn />
          {bingo ? 'Tổng điểm' : single ? 'Số đặc biệt' : 'Tổng các số'}
        </h2>
        <p className="subtitle">Số kỳ theo từng {single || bingo ? 'giá trị' : 'khoảng tổng'} đã ghi nhận</p>
        <Bars items={groupTotals(totals)} />
      </section>
      <div className="insight-stack">
        <section className="panel">
          <h2>
            <ChartColumn />
            Chẵn và lẻ
          </h2>
          <p className="subtitle">
            {single
              ? bingo
                ? 'Theo tổng điểm'
                : 'Theo số đặc biệt'
              : 'Theo số lượng giá trị chẵn và lẻ trong một kỳ'}
          </p>
          <Bars
            items={even
              .map((n, i) => [
                single ? (i ? 'Chẵn' : 'Lẻ') : i + ' chẵn · ' + (info.slotCount - i) + ' lẻ',
                n,
              ])
              .filter(([, n]) => n)}
          />
        </section>
        {shapes && <Shapes values={shapes} />}
      </div>
    </div>
  );
}

export async function loadInsights(game, data, signal) {
  const response = await fetch('data/insights-' + game + '.json', {signal, cache: 'no-cache'});
  if (!response.ok) throw Error('No analysis');
  const result = await response.json();
  if (
    result.latest !== data.recent[0].id ||
    result.total !== data.windows.at(-1).size ||
    !data.series.every((s, i) => data.windows.every((w, j) => result.series?.[i]?.[j]?.size === w.size))
  )
    throw Error('Snapshot mismatch');
  if (!signal.aborted) cache.set(data, result);
  return result;
}

export function Insights({view, game, data, mode, period, rows, focus, pick, label}) {
  const [payload, setPayload] = useState(() => data.insights ?? cache.get(data));
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (payload) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 15000);
    loadInsights(game, data, controller.signal)
      .then((result) => {
        if (active) setPayload(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [game, data, payload, retry]);
  if (failed)
    return (
      <p className="panel unavailable" role="alert">
        Chưa tải được phân tích khớp với kho dữ liệu.{' '}
        <button
          onClick={() => {
            setFailed(false);
            setRetry((n) => n + 1);
          }}
        >
          Thử lại
        </button>
      </p>
    );
  if (!payload)
    return (
      <div
        className="skeleton insight-columns"
        role="status"
        aria-busy="true"
        aria-label="Đang tải phân tích"
      >
        {[1, 2].map((n) => (
          <div key={n} className="panel">
            {Array.from({length: 7}, (_, i) => (
              <i key={i} />
            ))}
          </div>
        ))}
      </div>
    );
  const info = payload.series[mode][period];
  return (
    <div className="insights" data-insight={view}>
      <div className="snapshot-meta">
        {data.series[mode].label} ·{' '}
        {view === 1 ? 'Đến kỳ #' + payload.latest : fmt(info.size) + ' kỳ · Đến #' + payload.latest}
      </div>
      {view === 1 ? (
        <Changes compare={info.compare} rows={rows} label={label} focus={focus} pick={pick} />
      ) : view === 2 ? (
        <Pairs info={info} label={label} />
      ) : (
        <Distribution info={info} game={game} />
      )}
    </div>
  );
}
