import React, {useEffect, useRef, useState} from 'react';
import {Clock3, RefreshCw, Pause, Play} from 'lucide-react';
import {readLive, mergeRecent, delayUntilCheck, retryDelay, resultURL} from './live.js';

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
  const archive = useRef(data);
  useEffect(() => {
    archive.current = data;
  }, [data]);
  useEffect(() => {
    let timer, request, waitingSince;
    let failures = 0;
    const visible = () => !document.hidden && navigator.onLine !== false;
    function stop() {
      clearTimeout(timer);
      request?.abort();
      request = null;
    }
    async function update() {
      if (!visible() || request) return;
      clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      const previous = verified.get(game);
      let delay;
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
          waitingSince ??= Date.now();
          setState({drawing: true, waiting: result.waiting, result: previous});
        } else {
          // Verify overlap with the archive and with prior browser checks.
          const recent = mergeRecent(archive.current.recent, result.recent);
          result.recent = previous ? mergeRecent(previous.recent, recent) : recent;
          const advanced = previous && result.recent[0].id > previous.recent[0].id;
          // Never lose a known deadline on a transient response without a schedule.
          if (previous && !advanced) {
            result.next ??= previous.next;
            result.payout ??= previous.payout;
          }
          if (advanced || result.next?.at > Date.now()) waitingSince = undefined;
          verified.set(game, result);
          setState({result, advanced});
        }
        failures = 0;
        delay = delayUntilCheck(game, result, Date.now(), waitingSince);
      } catch {
        if (request === controller) {
          delay = retryDelay(game, previous, ++failures);
          setState({error: true, result: previous});
        }
      } finally {
        clearTimeout(timeout);
        if (request === controller) {
          request = null;
          if (auto && visible()) timer = setTimeout(update, delay);
        }
      }
    }
    function visibility() {
      if (!visible()) {
        stop();
        setState((s) => ({...s, loading: false, offline: !navigator.onLine}));
        return;
      }
      setState((s) => ({...s, loading: !!request, offline: false}));
      if (auto) update();
    }
    check.current = update;
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', visibility);
    window.addEventListener('offline', visibility);
    window.addEventListener('pageshow', restore);
    function restore(event) {
      if (event.persisted) visibility();
    }
    return () => {
      stop();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', visibility);
      window.removeEventListener('offline', visibility);
      window.removeEventListener('pageshow', restore);
    };
  }, [game, auto]);
  return {...state, auto, toggle: () => setAuto((v) => !v), refresh: () => check.current?.()};
}

function NextDraw({next, auto}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.ceil((next.at - now) / 1000);
  if (remaining <= 0)
    return (
      <span className="upcoming">
        {auto ? 'Đang chờ kết quả' : 'Đã đến giờ quay'} #{next.id}
      </span>
    );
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
  const {auto, loading, error, drawing, result, advanced, offline} = live;
  const message = offline
    ? 'Mất kết nối'
    : error
      ? result
        ? 'Giữ kết quả đã xác nhận lúc'
        : 'Chưa xác nhận được · dùng dữ liệu kho'
      : drawing
        ? live.waiting
          ? 'Đang chờ kết quả #' + live.waiting
          : 'Đang quay · chờ xác nhận'
        : loading
          ? 'Đang kiểm tra Vietlott…'
          : result
            ? advanced
              ? 'Đã cập nhật #' + result.recent[0].id + ' lúc'
              : 'Đã kiểm tra'
            : 'Dữ liệu kho';
  return (
    <div className="updates">
      <span className="check-status" role="status">
        <i className={error || offline ? 'warning' : result && !drawing ? 'good' : ''} />
        {message} {result && !offline && !loading && !drawing && clock.format(result.checked)}
      </span>
      {result?.next && !drawing && !offline && <NextDraw next={result.next} auto={auto} />}
      <div className="update-buttons">
        <button
          onClick={live.toggle}
          title={auto ? 'Tạm dừng tự cập nhật' : 'Bật tự cập nhật theo lịch quay'}
          aria-pressed={auto}
          aria-label="Tự động cập nhật"
        >
          {auto ? <Pause size={14} /> : <Play size={14} />}
          {auto ? (result?.next ? 'Theo giờ quay' : 'Tự động') : 'Đã tạm dừng'}
        </button>
        <button onClick={live.refresh} disabled={loading || offline} className={loading ? 'checking' : ''}>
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
