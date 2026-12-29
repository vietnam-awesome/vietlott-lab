import React, {useEffect, useRef, useState} from 'react';
import {Clock3, RefreshCw, Pause, Play} from 'lucide-react';
import {readLive, mergeRecent, delayUntilCheck, resultURL} from './live.js';

const verified = new Map();
const clock = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

// Dashboard is keyed by game. A failed check must never evict the last verified set.
export function useUpdates(game, data, auto, setAuto) {
  const [state, setState] = useState(() => ({result: verified.get(game)}));
  const check = useRef(null);
  useEffect(() => {
    let timer, request;
    function stop() {
      clearTimeout(timer);
      request?.abort();
      request = null;
    }
    async function update() {
      if (document.hidden || request) return;
      clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      const previous = verified.get(game);
      let delay = 60000;
      setState((s) => ({...s, loading: true}));
      try {
        const response = await fetch(resultURL(game), {
          signal: controller.signal,
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
        });
        if (!response.ok) throw Error('Feed unavailable');
        const raw = await response.json();
        if (controller.signal.aborted) throw Error('Cancelled');
        const result = readLive(game, raw);
        if (result.drawing) {
          setState({drawing: true, result: previous});
        } else {
          // Verify overlap with the archive and with prior browser checks.
          const recent = mergeRecent(data.recent, result.recent);
          result.recent = previous ? mergeRecent(previous.recent, recent) : recent;
          verified.set(game, result);
          setState({result});
        }
        delay = delayUntilCheck(game, result);
      } catch {
        if (request === controller) setState({error: true, result: previous});
      } finally {
        clearTimeout(timeout);
        if (request === controller) {
          request = null;
          if (auto && !document.hidden) timer = setTimeout(update, delay);
        }
      }
    }
    function visibility() {
      stop();
      setState((s) => ({...s, loading: false}));
      if (auto && !document.hidden) update();
    }
    check.current = update;
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', visibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', visibility);
    };
  }, [game, data, auto]);
  return {...state, auto, toggle: () => setAuto((v) => !v), refresh: () => check.current?.()};
}

function NextDraw({next}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.ceil((next.at - now) / 1000);
  if (remaining <= 0) return <span>Đang chờ kết quả #{next.id}</span>;
  const countdown = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  return (
    <span className="upcoming">
      <Clock3 size={15} />
      Kỳ #{next.id} · {next.stamp.slice(11, 16)} ngày {next.stamp.slice(8, 10)}/{next.stamp.slice(5, 7)}
      {remaining < 86400 && <b aria-label="Thời gian còn lại">{countdown}</b>}
    </span>
  );
}

export function Updates({live}) {
  const {auto, loading, error, drawing, result} = live;
  const message = error
    ? result
      ? 'Giữ kết quả đã xác nhận lúc'
      : 'Chưa xác nhận được · dùng dữ liệu kho'
    : drawing
      ? 'Đang quay · chờ xác nhận'
      : loading
        ? 'Đang kiểm tra Vietlott…'
        : result
          ? 'Đã kiểm tra'
          : 'Dữ liệu kho';
  return (
    <div className="updates">
      <span className="check-status" role="status">
        <i className={error ? 'warning' : result && !drawing ? 'good' : ''} />
        {message} {result && !loading && !drawing && clock.format(result.checked)}
      </span>
      {result?.next && !drawing && !error && <NextDraw next={result.next} />}
      <div className="update-buttons">
        <button onClick={live.toggle} aria-pressed={auto} aria-label="Tự động cập nhật">
          {auto ? <Pause size={14} /> : <Play size={14} />}
          {auto ? 'Tự động' : 'Đã tạm dừng'}
        </button>
        <button onClick={live.refresh} disabled={loading} className={loading ? 'checking' : ''}>
          <RefreshCw size={15} />
          Làm mới
        </button>
      </div>
    </div>
  );
}

export function Skeleton({view}) {
  return (
    <div className="skeleton" role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
      <div className="placeholder-hero">
        <div>
          <i />
          <i />
          <i />
        </div>
        <span>
          {Array.from({length: 6}, (_, i) => (
            <i key={i} />
          ))}
        </span>
      </div>
      <i className="placeholder-tools" />
      {view === 'analysis' ? (
        <div className="panels">
          <div className="panel">
            <i />
            <div className="placeholder-grid">
              {Array.from({length: 55}, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
          <div className="panel">
            {Array.from({length: 10}, (_, i) => (
              <i key={i} />
            ))}
          </div>
        </div>
      ) : (
        <div className="panel">
          {Array.from({length: view === 'history' ? 12 : 4}, (_, i) => (
            <i key={i} />
          ))}
        </div>
      )}
    </div>
  );
}
