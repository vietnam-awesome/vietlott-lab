import {GameNav} from './GameNav.jsx';
export {GameNav};
import {BouncyAccordion} from './beui/BouncyAccordion.jsx';
import {Select} from './beui/Select.jsx';
import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {
  ChartNoAxesColumn,
  History,
  Database,
  ArrowUpRight,
  Download,
  CircleCheck,
  Grid2X2,
  Trophy,
  BookOpen,
  Calculator,
  ListChecks,
  FlaskConical,
  CircleHelp,
  Sparkles,
  CalendarDays,
  Clock3,
  ChartColumnIncreasing,
  Info,
} from 'lucide-react';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './style.css';
import './archive.css';
import './beui/theme.css';
import {mergeRecent} from './live.js';
import {useUpdates, Updates, Skeleton} from './Updates.jsx';
import {Insights, loadInsights} from './Insights.jsx';
import {Switch, Tabs} from './beui/Controls.jsx';
import {benchmarkItem, Explanation} from './Benchmark.jsx';
import {bingoOverlap, compare, forecastFor, model, scored} from '../src/eplus.mjs';
import {rank, gapBand} from '../statistics.mjs';
import {bingo, guides} from '../src/game-rules.js';
import {repo, games} from '../src/catalog.js';
import {analyses, sections, routeFor} from '../src/routes.js';
import {startNavigation, currentPage, listen, updateHead} from './navigation.js';

const views = {
  analysis: ['Phân tích', ChartNoAxesColumn],
  history: ['Lịch sử', History],
  data: ['Dữ liệu', Database],
};

const cache = new Map();
const fmt = (n) => n.toLocaleString('vi-VN');
const date = (s) => (s ? s.split('-').reverse().join('/') : 'Chưa xuất hiện');
const pad = (n, width = 2) => String(n).padStart(width, '0');
const tiers = ['Đặc biệt', 'Nhất', 'Nhì', 'Ba'];

function Results({game, values, full = false}) {
  const summary = game === 'bingo18' && bingo(values);
  const max = game.startsWith('max');
  if (max && full)
    return (
      <div className="tiers">
        {tiers.map((label, i) => (
          <div key={label}>
            <b>{label}</b>
            {values.slice(i * (i + 1), (i + 1) * (i + 2)).join('  ')}
          </div>
        ))}
      </div>
    );
  const extra = game === 'power655' || game === 'lotto535';
  return (
    <div className={'balls ' + game}>
      {max && <span>Đặc biệt</span>}
      {(max ? values.slice(0, 2) : values).map((v, i) => {
        const special = extra && i === values.length - 1;
        return (
          <React.Fragment key={i}>
            {special && <span>+</span>}
            <b className={special ? 'bonus' : ''} title={special ? 'Số đặc biệt' : undefined}>
              {game === 'bingo18' ? v : pad(v)}
            </b>
          </React.Fragment>
        );
      })}
      {summary && <span>Tổng {summary.total} · {summary.group}</span>}
    </div>
  );
}

function ThemeSwitch() {
  const current = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const [dark, setDark] = useState(current);
  useEffect(() => {
    const sync = () => setDark(current());
    window.addEventListener('themechange', sync);
    return () => window.removeEventListener('themechange', sync);
  }, []);
  return (
    <div className="theme-switch">
      <Switch checked={dark} onCheckedChange={value => window.setVietlottTheme(value)} label="Chế độ tối" />
    </div>
  );
}

export function Header({game, view}) {
  return (
    <header>
      <div className="wrap">
        <a className="brand" href="./">
          <span className="mark" aria-hidden="true">
            {Array.from({length: 9}, (_, i) => (
              <i key={i} />
            ))}
          </span>
          Vietlott <em>Lab</em>
        </a>
        <nav>
          {Object.entries(views).map(([id, [text, Icon]]) => (
            <a href={routeFor(game, id).path} aria-current={id === view ? 'page' : undefined} key={id}>
              <Icon size={17} />
              {text}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <ThemeSwitch />
          <a className="github" href={repo}>
            GitHub <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
    </header>
  );
}

export function ResultHero({game, latest, official, status, heading, live, archive = false}) {
  const name = games[game][0];
  const prefix = heading?.endsWith(name) ? heading.slice(0, -name.length) : '';
  return (
    <section className="hero">
      <div>
        <div className="eyebrow">{archive ? (
          <a href={routeFor(game, 'history').path}>Lịch sử kết quả →</a>
        ) : live ? 'KẾT QUẢ GẦN NHẤT' : 'KỲ CUỐI TRONG KHO'}</div>
        <h1>
          {prefix && <span className="page-context">{prefix}</span>}{name} <span>#{latest.id}</span>
        </h1>
        <div className="meta">
          <CalendarDays size={15} />
          {latest.time && latest.time + ' · '}
          {date(latest.date)}
          <i /> {official && <CircleCheck size={15} />}
          {status}
        </div>
      </div>
      <Results game={game} values={latest.values} />
    </section>
  );
}

function Overview({game, data, live, heading}) {
  const latest = live.result?.recent[0] ?? data.recent[0];
  const official = !!live.result || data.source.official;
  const status = official ? 'Vietlott' : data.source.pair ? 'Đã khớp giải đặc biệt' : 'Nguồn dự phòng';
  return (
    <div className="draw-overview">
      <ResultHero game={game} latest={latest} official={official} status={status}
        heading={heading} live={!!live.result} />
      <Updates live={live} game={game} />
    </div>
  );
}

export function GameNotes({game, data, live}) {
  const latest = live?.result?.recent[0] ?? data.recent[0];
  const count = data.windows.at(-1).size;
  const items = [
    {
      id: 'play-guide',
      title: 'Cách chơi ' + games[game][0],
      icon: <BookOpen size={18} />,
      description: guides[game].map((line) => <p key={line}>{line}</p>),
    },
  ];
  if (live && data.missing > 0)
    items.push({
      id: 'coverage',
      title: 'Dữ liệu thiếu ' + fmt(data.missing) + ' kỳ',
      icon: <CircleHelp size={18} />,
      description: <p>Thống kê dựa trên {fmt(count)} kỳ đã lưu. Không tính các kỳ thiếu kết quả.</p>,
    });
  return (
    <div className="game-notes">
      {latest.id !== data.recent[0].id && (
        <p className="note cutoff">
          <Info size={16} />
          Thống kê và CSV đến kỳ #{data.recent[0].id}.
        </p>
      )}
      <BouncyAccordion items={items} />
    </div>
  );
}

function Analysis({game, data, view}) {
  const [mode, setMode] = useState(0);

  const [metric, setMetric] = useState(0);
  const [period, setPeriod] = useState(
    Math.max(
      0,
      data.windows.findIndex((w) => w.size === 100),
    ),
  );
  const [order, setOrder] = useState('number');
  const [selected, select] = useState(null);
  const [page, setPage] = useState(0);
  const key = ['count', 'days', 'skipped'][metric];
  const unit = ['lần', 'ngày', 'kỳ'][metric];
  const max = game.startsWith('max');
  const label = (n) => pad(n, max ? 3 : 2);
  const rows = data.series[mode].rows.map((r) => ({...r, count: r.counts[period]}));
  const sorted = rank(rows, key);
  const ordered = order === 'number' ? rows : rank(rows, order);
  const top = sorted.filter((r) => r[key] !== null && (metric || r.count > 0)).slice(0, 10);
  const best = top[0]?.[key] ?? 0;
  const low = sorted.at(-1)[key] ?? 0;
  const focus = rows.find((r) => r.number === selected) ?? top[0];
  const active = data.windows[period];
  const level = (r) =>
    key === 'days' ? gapBand(r.days) : 'c' + Math.round((5 * (r[key] - low)) / (best - low || 1));
  const value = (r) => (r[key] === null ? '—' : fmt(r[key]) + ' ' + unit);
  const changeMode = (i) => {
    setMode(i);
    select(null);
    setPage(0);
  };
  function pick(r) {
    select(r.number);
    setPage(Math.floor(ordered.indexOf(r) / 100));
  }
  return (
    <>
      <div className="insight-nav">
        <Tabs
          label="Loại phân tích"
          items={analyses.map((id) => sections[id][1])}
          links={analyses.map((_, i) => routeFor(game, 'analysis', i).path)}
          value={view}
        />
      </div>
      <div className="toolbar">
        {!import.meta.env.SSR && view === 0 && (
          <Tabs
            label="Chỉ số"
            items={['Tần suất', 'Ngày vắng', 'Kỳ vắng']}
            value={metric}
            onChange={(i) => {
              setMetric(i);
              select(null);
              setPage(0);
            }}
          />
        )}
        {import.meta.env.SSR ? (
          <span>{data.series[mode].label}</span>
        ) : game === 'power655' ? (
          <Switch checked={!!mode} onCheckedChange={(v) => changeMode(+v)} label="Tính cả số đặc biệt" />
        ) : (
          data.series.length > 1 && (
            <Tabs
              label="Nhóm kết quả"
              items={data.series.map((s) => s.label)}
              value={mode}
              onChange={changeMode}
            />
          )
        )}
        <Select label="Khoảng thống kê" value={period}
          onChange={index => {
            setPeriod(index);
            setPage(0);
            if (view !== 1) select(null);
          }}
          options={data.windows.map(({size}, i) => ({
            value: i,
            label: view === 1 && 2 * size > data.windows.at(-1).size
              ? i === data.windows.length - 1 ? 'Hai nửa lịch sử' : fmt(size) + ' kỳ (thiếu dữ liệu)'
              : i === data.windows.length - 1 ? 'Tất cả' : fmt(size) + ' kỳ gần nhất',
          }))} />
      </div>
      {view !== 0 ? (
        <Insights
          key={data.recent[0].id}
          view={view}
          game={game}
          data={data}
          mode={mode}
          period={period}
          rows={rows}
          label={label}
          focus={focus}
          pick={pick}
        />
      ) : (
        <div className="panels">
          <section className="panel matrix">
            <div className="heading">
              <h2>
                <Grid2X2 />
                Ma trận số
              </h2>
              <Select label="Sắp xếp" value={order}
                onChange={key => {setOrder(key); setPage(0);}}
                options={[
                  {value:'number', label:'Theo bộ số'},
                  {value:'count', label:'Tần suất cao'},
                  {value:'days', label:'Vắng nhiều ngày'},
                  {value:'skipped', label:'Vắng nhiều kỳ'},
                ]} />
            </div>
            <p className="subtitle">
              {metric
                ? 'Tính đến kỳ #' + data.recent[0].id
                : fmt(active.size) + ' kỳ  ·  ' + date(active.start) + ' – ' + date(data.recent[0].date)}
            </p>
            {max && (
              <Select label="Trang bộ số" value={page} onChange={setPage}
                options={Array.from({length:10}, (_,i) => ({
                  value:i,
                  label:order === 'number' ? label(i * 100) + ' – ' + label(i * 100 + 99) : 'Trang ' + (i + 1),
                }))} />
            )}
            <div
              className="matrix-grid"
              style={{'--cols': {55: 11, 45: 9, 35: 7, 16: 8, 12: 6, 6: 6}[rows.length] ?? 10}}
            >
              {ordered.slice(page * 100, page * 100 + 100).map((r) => (
                <button
                  className={level(r)}
                  key={r.number}
                  aria-pressed={r === focus}
                  title={date(r.date)}
                  onClick={() => pick(r)}
                >
                  <b>{label(r.number)}</b>
                  <small>{r[key] === null ? '—' : fmt(r[key])}</small>
                </button>
              ))}
            </div>
            <div className="legend">
              {key === 'days' ? (
                <>
                  0 ngày <i className="now" /> 1–14 <i className="short" />
                  15–29 <i className="medium" /> ≥30 <i className="long" />
                </>
              ) : (
                <>
                  {key === 'count' ? 'Ít lần' : 'Ít kỳ'}{' '}
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <i key={i} className={'c' + i} />
                  ))}{' '}
                  {key === 'count' ? 'Nhiều lần' : 'Nhiều kỳ'}
                </>
              )}
            </div>
            <div className="focus" aria-live="polite">
              <strong>{label(focus.number)}</strong>
              <div>
                <b>
                  {fmt(focus.count)} lần trong {fmt(active.size)} kỳ
                </b>
                <div>
                  {focus.date
                    ? 'Gần nhất ' +
                      date(focus.date) +
                      ' · Vắng ' +
                      fmt(focus.days) +
                      ' ngày (' +
                      fmt(focus.skipped) +
                      ' kỳ)'
                    : 'Chưa xuất hiện trong kho'}
                </div>
              </div>
            </div>
          </section>
          <section className="panel ranking">
            <h2>
              {metric ? <Clock3 /> : <ChartColumnIncreasing />}Top {top.length}{' '}
              {metric ? 'vắng lâu' : 'xuất hiện nhiều'}
            </h2>
            <p className="subtitle">
              {metric ? 'Theo ' + unit + ' đã vắng' : fmt(active.size) + ' kỳ đã chọn'}
            </p>
            {top.map((r, i) => (
              <button
                className="bar"
                key={r.number}
                onClick={() => pick(r)}
                title={'Gần nhất ' + date(r.date)}
              >
                <small>{i + 1}</small>
                <b>{label(r.number)}</b>
                <span>
                  <i style={{width: (100 * r[key]) / (best || 1) + '%'}} />
                </span>
                <strong>{value(r)}</strong>
              </button>
            ))}
          </section>
        </div>
      )}
      <p className="note">
        <Info size={16} />
        <span>
          {view === 0 && 'Ngày và kỳ vắng tính trên toàn bộ dữ liệu đã ghi nhận.'}
          {view !== 2 &&
            game === 'bingo18' &&
            mode === 1 &&
            ' Mỗi mặt được đếm cả khi xuất hiện nhiều lần trong một kỳ.'}
          {view !== 2 && max && ' Mỗi bộ ba được đếm theo số lần xuất hiện trong nhóm giải đã chọn.'} Tần suất
          quá khứ không dự đoán kết quả kỳ sau.
        </span>
      </p>
      {data.test && <Research test={data.test} />}
    </>
  );
}

function Research({test}) {
  const decimal = (n) => n.toFixed(3).replace('.', ',');
  const average = (hits) => decimal(hits.reduce((s, n, i) => s + n * i, 0) / test.trials);
  return (
    <BouncyAccordion
      className="research"
      items={[
        {
          id: 'research-strategy',
          title: 'Kiểm chứng chiến lược chọn số theo tần suất',
          icon: <FlaskConical size={18} />,
          description: (
            <>
              <p>
                Chọn 6 số từ {test.lookback} kỳ trước mỗi lần quay và so với 6 số chính. Trung bình trong{' '}
                {fmt(test.trials)} kỳ kiểm tra từ {date(test.start)}, nhóm xuất hiện nhiều trùng{' '}
                {average(test.hits.hot)} số, nhóm ít xuất hiện trùng {average(test.hits.cold)} số.
              </p>
              <p>
                Kỳ vọng ngẫu nhiên là {decimal(test.random)}. Dải tham chiếu 95% cho trung bình là{' '}
                {decimal(test.random - test.margin95)} – {decimal(test.random + test.margin95)}.
              </p>
              <a href="data/report.json">Xem báo cáo JSON</a>
            </>
          ),
        },
      ]}
    />
  );
}

function Forecast({game, recent, ledger, next, stale, report}) {
  const forecast = forecastFor(game, recent, ledger, next);
  const [rank, setRank] = useState(0);
  const choice = forecast?.top?.[rank];
  const picks = rank && choice ? choice.picks : forecast?.picks;
  const rows = scored(game, recent, ledger);
  function proof(row) {
    return (
      <a href={repo + '/blob/' + row.commit + '/data/eplus.json'}>
        Công bố lúc {new Date(row.published).toLocaleString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'})} (VN)
      </a>
    );
  }
  const hits = rows.reduce((sum, row) => sum + row.hits, 0);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const overlap = game === 'bingo18' && forecast && bingoOverlap(picks, recent[0]);
  const extra = rows[0]?.bonus != null;
  const unit =
    game === 'max3dpro'
      ? 'vị trí'
      : game.startsWith('max')
        ? 'bộ ba đặc biệt'
        : game === 'bingo18'
          ? 'mặt'
          : 'số chính';
  function numbers(values) {
    if (game === 'bingo18') {
      const {total, group} = bingo(values);
      return values.join(' + ') + ' = ' + total + ' · ' + group;
    }
    const hasBonus = game === 'power655' || game === 'lotto535';
    const main = game.startsWith('max') ? values.slice(0, 2) : hasBonus ? values.slice(0, -1) : values;
    return (
      main.map((v) => pad(v, game.startsWith('max') ? 3 : game === 'bingo18' ? 1 : 2)).join(' ') +
      (hasBonus ? ' + ' + pad(values.at(-1)) : '')
    );
  }
  const items = [
    {
      id: 'method',
      title: 'Công thức ePlus',
      icon: <Calculator size={18} />,
      description: (
        <>
          {forecast?.alternatives && (
            <div className="other-picks">
              <strong>Cùng dữ liệu đầu vào · Kỳ #{forecast.id}</strong>
              <div>
                Ưu tiên 10 kỳ <b>{numbers(forecast.alternatives.v3)}</b>
              </div>
              <div>
                Tần suất 30 kỳ <b>{numbers(forecast.alternatives.flat)}</b>
              </div>
            </div>
          )}
          {!forecast?.schedule && (
            <p>Mã dự đoán là mã kế tiếp trong dữ liệu hiện có. Lịch dự kiến chưa xác nhận mã kỳ.</p>
          )}
          <p>Chỉ chấm dự đoán đã công bố trước giờ quay. Tần suất cũ không làm tăng xác suất trúng.</p>
          {forecast?.model === model ? (
            <p>
              Trong 30 kỳ, mỗi lần xuất hiện được 1 điểm, riêng kỳ mới nhất được 0,25 điểm.
              {game.startsWith('max') && ' Mỗi bộ ba được cộng thêm điểm trung bình của ba chữ số theo vị trí.'}
              {' '}Khi bằng điểm, mã kỳ đích quyết định thứ tự. Điểm không biểu thị xác suất trúng.
            </p>
          ) : forecast ? (
            <p>Bộ đã công bố giữ nguyên theo công thức tại thời điểm chốt.</p>
          ) : null}
          <p>
            {game === 'bingo18'
              ? 'Xếp hạng cả bộ ba, giữ số lặp và bỏ qua thứ tự.'
              : game === 'max3dpro'
                ? 'Xếp hạng riêng từng vị trí của cặp Đặc biệt.'
                : 'Chọn các số có điểm cao nhất.'}{' '}
            Số đặc biệt tính riêng. Keno và
            Bingo18 tính lại sau mỗi kết quả mới. Bộ số có thể trùng kỳ trước.
          </p>
        </>
      ),
    },
    {
      id: 'scores',
      icon: <ListChecks size={18} />,
      title: rows.length ? (
        <>
          Đối chiếu {rows.length} kỳ (
          {((100 * hits) / total).toLocaleString('vi-VN', {maximumFractionDigits: 2})}%
          {game === 'bingo18' && ' mặt trùng'})
        </>
      ) : (
        'Đối chiếu'
      ),
      description: rows.length ? (
        <>
          <p>
            Chỉ tính bộ chính đã công bố cho từng kỳ. Trùng {hits}/{total}{' '}
            {unit} trên {rows.length} kỳ đủ điều kiện trong {Math.min(30, recent.length)} kỳ gần nhất.
          </p>
          {extra && (
            <p>
              Số đặc biệt trùng {rows.filter((r) => r.bonus).length}/{rows.length} kỳ.
            </p>
          )}
          {game === 'bingo18' && (
            <p>
              Đúng cả bộ ba {rows.filter((r) => r.hits === 3).length}/{rows.length} kỳ · Đúng tổng{' '}
              {rows.filter((r) => r.sameTotal).length}/{rows.length} kỳ · Đúng nhóm{' '}
              {rows.filter((r) => r.sameGroup).length}/{rows.length} kỳ
            </p>
          )}
          <p>
            Kỳ chỉ có ngày quay cần bản ghi từ trước ngày đó.{' '}
            {game === 'max3dpro'
              ? 'Đối chiếu từng bộ theo đúng vị trí.'
              : 'Mỗi số chỉ được ghép một lần, không xét thứ tự.'}{' '}
            Tỷ lệ trên tính theo số phần tử trùng, không phải tỷ lệ trúng giải.
          </p>
          {rows.map((row) => (
            <article key={row.id}>
              <strong>
                #{row.id} · Trùng {row.hits}/{row.count} {unit}
                {game === 'bingo18' && (row.hits === 3 ? ' · Đúng cả bộ ba' : ' · Khác bộ ba')}
                {game === 'bingo18' && (row.sameTotal ? ' · Đúng tổng' : ' · Lệch tổng')}
                {game === 'bingo18' && (row.sameGroup ? ' · Đúng nhóm' : ' · Lệch nhóm')}
                {row.reversed && ' · Đảo thứ tự'}
                {row.jackpot2 && ' · 5 số chính + số đặc biệt trong 6 số chọn'}
                {extra && (row.bonus ? ' · Trùng số đặc biệt' : ' · Lệch số đặc biệt')}
              </strong>
              <div>
                {row.top ? 'Top 1' : 'ePlus'} <b>{numbers(row.picks)}</b>
              </div>
              {row.top?.slice(1).map(({picks}, i) => {
                const check = compare(game, picks, row.values);
                return (
                  <div key={i}>
                    Top {i + 2} <b>{numbers(picks)}</b> · {check.hits}/{check.count} {unit}
                    {check.bonus != null && (check.bonus ? ' · Trùng ĐB' : ' · Lệch ĐB')}
                    {game === 'bingo18' && (check.sameTotal ? ' · Đúng tổng' : ' · Lệch tổng')}
                  </div>
                );
              })}
              {row.alternatives &&
                Object.entries(row.alternatives).map(([key, values]) => {
                  const check = compare(game, values, row.values);
                  return (
                    <div key={key}>
                      {key === 'v3' ? 'Ưu tiên 10 kỳ' : 'Tần suất 30 kỳ'} <b>{numbers(values)}</b> · {check.hits}/
                      {check.count} {unit}
                    </div>
                  );
                })}
              <div>
                Thực tế <b>{numbers(row.values)}</b>
              </div>
              {proof(row)}
            </article>
          ))}
        </>
      ) : (
        <p>Chưa có kỳ đủ điều kiện đối chiếu. Chỉ tính bộ số đã chốt trước giờ quay.</p>
      ),
    },
  ];
  if (report?.n) items.push(benchmarkItem({game, report, unit, rank: choice ? rank : 0}));
  return (
    <section className="panel eplus">
      <div className="forecast-overview">
        <div className="forecast-heading">
          <h2>
            <Sparkles size={17} />
            Dự đoán ePlus
            {forecast && <span>Kỳ tiếp theo #{forecast.id}</span>}
          </h2>
          {forecast && (
            <div className="forecast-meta">
              <span>{forecast.record ? proof(forecast.record) : 'Tạm tính'}</span>
              <span>Dựa trên 30 kỳ đến #{forecast.through}</span>
            </div>
          )}
          {overlap && <small className="forecast-overlap">{overlap}</small>}
          {forecast && stale && <small role="status">Dữ liệu có thể chậm. Kỳ dự đoán có thể đã qua.</small>}
        </div>
        {forecast ? (
          <div className="forecast-numbers">
            {game === 'keno' && forecast.picks.length !== 10 && <small>Bản cũ · 20 số</small>}
            {choice && (
              <div className="pick-switch">
                <Tabs
                  label="Xếp hạng dự đoán"
                  items={['Top 1', 'Top 2', 'Top 3']}
                  value={rank}
                  onChange={setRank}
                />
              </div>
            )}
            <Results game={game} values={picks} />
            {choice && <Explanation game={game} choice={choice} />}
          </div>
        ) : (
          <p>Cần đủ 30 kỳ để tính bộ số.</p>
        )}
      </div>
      <BouncyAccordion className="forecast-sections" items={items} />
    </section>
  );
}

// Reference amounts in thousands of VND for a single 10,000 VND play.
// Never use reference values to infer the total paid for a drawing.
const kenoAwards = [
  {1:20}, {2:90}, {3:200,2:20}, {4:400,3:50,2:10}, {5:4400,4:150,3:10},
  {6:12500,5:450,4:40,3:10}, {7:40000,6:1200,5:100,4:20,3:10},
  {8:200000,7:5000,6:500,5:50,4:10,0:10},
  {9:800000,8:12000,7:1500,6:150,5:30,4:10,0:10},
  {10:2000000,9:150000,8:7400,7:600,6:80,5:20,0:10},
];
const awards = {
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

function PrizePanel({game, data, live, history}) {
  const draw = live.result?.recent?.[0] ?? data.recent[0];
  const payout = live.result?.payout ?? (draw.id === data.recent[0].id ? data.source.prizes : null);
  const rows = awards[game];
  const money = (value) => fmt(value) + ' ₫';
  // Official Power and Mega tiers list shared jackpots before fixed prizes.
  const jackpots = payout ? rows.findIndex(([, amount]) => amount != null) : 0;
  const peak = Math.max(...rows.map(([, amount]) => amount || 0));
  return (
    <BouncyAccordion
      className="prize-panel"
      defaultValue={history ? 'prizes' : null}
      items={[
        {
          id: 'prizes',
          title: (
            <>
              <span className="prize-title">
                <Trophy size={18} /> Giải thưởng <small>Kỳ #{draw.id}</small>
              </span>
              {jackpots > 0 ? (
                rows.slice(0, jackpots).map(([name, , condition], i) => (
                  <span className="prize-pot" key={name}>
                    <span>{name} <small>{condition}</small><small>{fmt(payout.counts[i])} lượt trúng</small></span>
                    <strong>{money(payout.amounts[i])}</strong>
                  </span>
                ))
              ) : (
                <span className="prize-value">
                  <span>{rows[0][1] == null ? 'Giải cố định cao nhất' : 'Cao nhất mỗi lượt'}</span>
                  <strong>{money(peak * 1000)}</strong>
                </span>
              )}
            </>
          ),
          description: (
            <>
              <p>
                {payout
                  ? 'Giá trị Jackpot là quỹ chung. Các giải bên dưới tính theo từng lượt trúng.'
                  : 'Mức thưởng tham khảo cho mỗi lượt chơi 10.000 ₫.'}
                {game === 'keno' && ' Bảng cơ bản. Bậc 8–10 có giới hạn trả thưởng theo kỳ.'}
              </p>
              {game === 'keno' && <p>Bậc là số lượng số bạn chọn. Dò với 20 số của kỳ quay, không xét thứ tự. Bậc 8, 9 và 10 có giải khi không trùng số nào.</p>}
              {game === 'bingo18' && <p>Dò theo kiểu chơi ghi trên vé. Khi tính tổng, cộng cả những số lặp lại.</p>}
              {game === 'power655' && (
                <p>Dò từng bộ 6 số riêng. Số đặc biệt chỉ dùng để xét Jackpot 2. Nếu chỉ trùng số đặc biệt, bộ số đó không trúng thưởng.</p>
              )}
              {game === 'lotto535' && <p>Dò số đặc biệt riêng. Chỉ trùng số đặc biệt cũng được giải Khuyến khích.</p>}
              {game.startsWith('max3d') && <p>Mỗi bộ ba phải đúng từng vị trí, kể cả số 0 ở đầu.</p>}
              <dl>
                {rows.slice(jackpots).map(([label, amount, condition], i) => (
                  <div key={label}>
                    <dt>
                      {label}
                      {condition && <small>{condition}</small>}
                      {payout && <small>{fmt(payout.counts[i + jackpots])} lượt trúng</small>}
                    </dt>
                    <dd style={{whiteSpace: 'nowrap'}}>
                      {payout ? money(payout.amounts[i + jackpots]) : amount ? money(amount * 1000) : 'Thay đổi theo kỳ'}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          ),
        },
      ]}
    />
  );
}

function DrawHistory({game, data, live}) {
  const recent = live.result?.recent ?? data.recent;
  const [query, setQuery] = useState('');
  const text = query.trim().replace(/^#/, '');
  const filtered = recent.filter((d) => d.id.includes(text) || date(d.date).includes(text));
  const gaps = Number(recent[0].id) - Number(recent.at(-1).id) + 1 - recent.length;
  return (
    <>
      <section className="panel">
        <div className="heading history-heading">
          <h2>
            <History />
            {recent.length} kỳ gần nhất
          </h2>
          <input
            type="search"
            aria-label="Tìm mã kỳ hoặc ngày"
            placeholder="Mã kỳ hoặc ngày dd/mm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {gaps > 0 && (
          <p className="note">
            Thiếu {fmt(gaps)} mã kỳ giữa các kết quả đã nhận. Kho sẽ được đối chiếu khi đồng bộ.
          </p>
        )}
        {!filtered.length && (
          <p role="status">
            Không tìm thấy trong {recent.length} kỳ gần nhất.{' '}
            <button className="clear" onClick={() => setQuery('')}>
              Xóa bộ lọc
            </button>
          </p>
        )}
        {filtered.map((d) => (
          <div className="draw" key={d.id}>
            <div>
              <b>#{d.id}</b> · {date(d.date)} {d.time && ' · ' + d.time}
            </div>
            <Results game={game} values={d.values} full />
          </div>
        ))}
      </section>
    </>
  );
}

function Sources({game, data}) {
  const source = data.source;
  const all = data.windows.at(-1);
  return (
    <section className="panel sources">
      <h2>
        <Database />
        Phạm vi và nguồn dữ liệu
      </h2>
      <p>
        {fmt(all.size)} kỳ đã ghi nhận từ {date(all.start)} đến {date(data.recent[0].date)}.
      </p>
      <p>
        {source.matched
          ? 'Kỳ cuối trong kho khớp cả hai nguồn.'
          : source.pair
            ? 'Kỳ cuối đã đối chiếu cặp giải đặc biệt.'
            : source.official
              ? 'Kỳ cuối lấy từ Vietlott, đang chờ đối chiếu.'
              : 'Kỳ cuối dùng dữ liệu dự phòng.'}{' '}
        {fmt(source.pending)} kỳ chưa được xác nhận đầy đủ từ Vietlott.
      </p>
      <p>
        Nguồn chính là{' '}
        <a href={'https://vietlott.vn/vi/san-pham/' + games[game][2] + '/ket-qua.html'}>Vietlott</a>. Kho{' '}
        <a href="https://github.com/vietvudanh/vietlott-data">vietlott-data</a> cung cấp dữ liệu lịch sử, đối
        chiếu và dự phòng.
      </p>
      <p>
        <a href={games[game][2] + '.html'}>Xem trang kết quả và nguồn dữ liệu {games[game][0]}</a>
      </p>
      <div className="archive-links">
        <a className="download" href={'data/' + game + '.csv'} download>
          <Download size={17} /> Tải CSV · {fmt(all.size)} kỳ
        </a>
        <a href={'data/' + game + '.json'}>Thống kê JSON</a>
        <a href={'data/insights-' + game + '.json'}>Phân tích JSON</a>
        <a href="data/catalog.json">Danh mục JSON</a>
      </div>
    </section>
  );
}

// The published statistics can catch up while a tab stays open. Keep filter
// state in the mounted Analysis component and never mix two archive versions.
function usePublishedData(game, data, live, refresh) {
  const behind = live.result?.recent[0].id > data.recent[0].id;
  const latest = React.useRef(live.result);
  useEffect(() => {
    latest.current = live.result;
  }, [live.result]);
  useEffect(() => {
    if (!behind || !live.auto) return;
    let request;
    async function checkArchive() {
      if (document.hidden || !navigator.onLine || request) return;
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch('data/' + game + '.json', {
          cache: 'no-cache',
          signal: controller.signal,
        });
        if (!response.ok) return;
        const candidate = await response.json();
        const id = candidate.recent?.[0]?.id;
        if (
          controller.signal.aborted ||
          !id ||
          id <= data.recent[0].id ||
          id > latest.current.recent[0].id ||
          !candidate.source ||
          candidate.windows?.length !== data.windows.length ||
          candidate.windows.at(-1).size < data.windows.at(-1).size ||
          candidate.series?.length !== data.series.length ||
          candidate.series.some((s, i) => s.rows?.length !== data.series[i].rows.length)
        )
          return;
        mergeRecent(data.recent, candidate.recent);
        mergeRecent(candidate.recent, latest.current.recent);
        cache.set(game, candidate);
        refresh((n) => n + 1);
      } catch {
        // Network failures or conflicts leave the last verified archive intact.
      } finally {
        clearTimeout(timeout);
        request = null;
      }
    }
    const timer = setInterval(checkArchive, 15 * 60_000);
    return () => {
      clearInterval(timer);
      request?.abort();
    };
  }, [behind, live.auto, data, game, refresh]);
}

function Dashboard({heading, game, data, view, section, auto, setAuto, refresh}) {
  const live = useUpdates(game, data, auto, setAuto);
  usePublishedData(game, data, live, refresh);
  return (
    <div data-game={game}>
      <Overview heading={heading} game={game} data={data} live={live} />
      <div className="draw-insights">
        {(view === 'history' || (view === 'analysis' && section === 0)) && (
          <Forecast
            game={game}
            recent={live.result?.recent ?? data.recent}
            stale={live.error || live.offline}
            report={data.benchmark}
            ledger={data.forecasts ?? {}}
            next={live.result?.next}
          />
        )}
        <div className="draw-reference">
          {(view === 'analysis' || view === 'history') && (
            <PrizePanel key={game + view} game={game} data={data} live={live} history={view === 'history'} />
          )}
          <GameNotes game={game} data={data} live={live} />
        </div>
      </div>
      {view === 'analysis' ? (
        <Analysis game={game} data={data} view={section} />
      ) : view === 'history' ? (
        <DrawHistory game={game} data={data} live={live} />
      ) : (
        <Sources game={game} data={data} />
      )}
    </div>
  );
}

async function loadSummary(game, signal, retry) {
  const res = await fetch('data/' + game + '.json', {signal, cache: retry ? 'reload' : 'default'});
  if (!res.ok) throw Error(res.statusText);
  const summary = await res.json();
  if (!summary.recent?.length || !summary.series?.length || !summary.windows?.length || !summary.source)
    throw Error('Incomplete data');
  if (!signal.aborted) cache.set(game, summary);
  return summary;
}

// A failed JSON request must not permanently strand a direct visit on static HTML.
// Wake immediately on reconnect or tab restore, and stop when the product changes.
function waitForRetry(delay, signal) {
  return new Promise((resolve) => {
    function resume() {
      if (!signal.aborted && (document.hidden || navigator.onLine === false)) return;
      clearTimeout(timer);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
      signal.removeEventListener('abort', resume);
      resolve();
    }
    const timer = setTimeout(resume, delay);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    signal.addEventListener('abort', resume, {once: true});
  });
}

async function connectSummary(game, signal, onFailure) {
  const initialDelay = 750;
  let delay = initialDelay;
  while (!signal.aborted) {
    const request = new AbortController();
    const stop = () => request.abort();
    const timer = setTimeout(stop, 15000);
    signal.addEventListener('abort', stop, {once: true});
    try {
      return await loadSummary(game, request.signal, delay > initialDelay);
    } catch {
      if (signal.aborted) return;
      if (delay > initialDelay || navigator.onLine === false) onFailure();
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
    }
    await waitForRetry(delay, signal);
    delay = Math.min(60000, Math.max(5000, delay * 2));
  }
}

export function App({snapshot, counts}) {
  const [page, navigate] = useState(() => snapshot?.page ?? currentPage());
  const {game, view, section} = page ?? routeFor('power655', 'analysis');
  const [auto, setAuto] = useState(true);
  const [failure, setFailure] = useState(null);
  const [attempt, retry] = useState(0);
  const [, refresh] = useState(0);
  const data = snapshot?.data ?? cache.get(game);
  useEffect(() => listen(navigate), []);
  useEffect(() => updateHead(page, data), [page, data]);
  useEffect(() => {
    if (cache.has(game)) return;
    setFailure(null);
    const controller = new AbortController();
    connectSummary(game, controller.signal, () => setFailure(game)).then(() => {
      if (!controller.signal.aborted) refresh((n) => n + 1);
    });
    return () => controller.abort();
  }, [game, attempt]);
  return (
    <>
      <Header game={game} view={view} />
      <main className="wrap">
        <GameNav game={game} view={view} section={section} counts={counts} />
        {data ? (
          <Dashboard
            heading={page?.heading}
            refresh={refresh}
            section={section}
            auto={auto}
            setAuto={setAuto}
            key={game}
            game={game}
            data={data}
            view={view}
          />
        ) : failure === game ? (
          <p className="panel unavailable" role="alert">
            Chưa tải được dữ liệu {games[game][0]}. Trang sẽ tự thử lại.{' '}
            <button onClick={() => retry((n) => n + 1)}>Thử lại</button>
            {' · '}
            <a href={games[game][2] + '.html'}>Xem bản lưu</a>
          </p>
        ) : (
          <Skeleton view={view} />
        )}
      </main>
      {!snapshot &&
        createPortal(
          <footer className="wrap">
            <span>Dự án nghiên cứu độc lập · Không đại diện cho Vietlott</span>
            <a href="beui-license.txt">beUI</a>
            <a href={'data/' + game + '.csv'} download>
              <Download size={15} /> Tải CSV
            </a>
          </footer>,
          document.getElementById('page-footer'),
        )}
    </>
  );
}

async function startApp() {
  startNavigation();
  const root = document.getElementById('root');
  // Keep a directly opened page readable until its interactive data is ready.
  if (root.querySelector('[data-game]')) {
    const page = currentPage();
    if (page) {
      const summary = await connectSummary(page.game, new AbortController().signal, () => {
        root.querySelector('.check-status').textContent =
          'Đang hiển thị bản lưu. Trang sẽ tự thử kết nối lại.';
      });
      if (page.section) {
        // A missing analysis file must not prevent live results from starting.
        try {
          await loadInsights(page.game, summary, AbortSignal.timeout(15000));
        } catch {
          // The mounted Insights component retries separately.
        }
      }
    }
  }
  document.getElementById('page-footer').replaceChildren();
  const counts = Object.fromEntries(
    Array.from(document.querySelectorAll('#directory [data-product]'), ({dataset}) => [
      dataset.product, Number(dataset.count),
    ]),
  );
  createRoot(root).render(<App counts={counts} />);
}

if (!import.meta.env.SSR) startApp();
