import {nextSlot, drawTime} from '../src/schedule.js';
import React, {useEffect, useRef, useState} from 'react';
import {Clock3, RefreshCw, Pause, Play} from 'lucide-react';
import {fetchLatest, mergeRecent, delayUntilCheck, pendingDraw, retryDelay} from './live.js';

const verified = new Map();
// Survive pause/resume and switching away from a product while it is due.
const pendingByGame = new Map();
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
      const timeout = setTimeout(() => controller.abort(), 17000);
      const previous = verified.get(game);
      let pending = pendingDraw(pendingByGame.get(game), previous, null);
      let delay;
      setState((s) => ({...s, loading: true, retryAt: undefined}));
      try {
        const result = await fetchLatest(game, controller.signal, previous, archive.current.recent);
        if (controller.signal.aborted) throw Error('Cancelled');
        let advanced = false;
        if (!result.drawing) {
          // Verify overlap with the archive and with prior browser checks.
          const recent = mergeRecent(archive.current.recent, result.recent);
          result.recent = previous ? mergeRecent(previous.recent, recent) : recent;
          advanced = result.recent[0].id > (previous ?? archive.current).recent[0].id;
          // Never lose a known deadline on a transient response without a schedule.
          if (previous && !advanced) {
            result.next ??= previous.next;
            result.payout ??= previous.payout;
          }
          verified.set(game, result);
        }
        const now = Date.now();
        pending = pendingDraw(pending, previous, result, now);
        const drawing = result.drawing || !!pending;
        const confirmed = result.drawing ? previous : result;
        waitingSince = drawing ? (pending?.since ?? waitingSince ?? now) : undefined;
        failures = 0;
        delay = delayUntilCheck(game, {drawing, next: confirmed?.next, recheckAt: confirmed?.recheckAt}, now, waitingSince);
        if (confirmed?.mirrored) delay = Math.min(delay, 30000);
        setState({
          result: confirmed,
          advanced,
          drawing,
          waiting: pending?.id,
          inProgress: result.drawing && !result.waiting,
          retryAt: drawing ? now + delay : undefined,
        });
      } catch {
        if (request === controller) {
          delay = retryDelay(game, previous, ++failures);
          setState({error: true, result: previous, waiting: pending?.id, retryAt: Date.now() + delay});
        }
      } finally {
        clearTimeout(timeout);
        if (!pending && !verified.get(game)?.next) {
          const now = Date.now();
          delay = Math.min(delay, nextSlot(game, now) - now);
        }
        if (request === controller) {
          if (pending) pendingByGame.set(game, pending);
          else pendingByGame.delete(game);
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

function useSecondsUntil(at) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((at - now) / 1000));
}

function RetryCountdown({at}) {
  const seconds = useSecondsUntil(at);
  return (
    <span className="upcoming retry-clock">
      Kiểm tra lại sau <b>{seconds} giây</b>
    </span>
  );
}

function NextDraw({game, next}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const official = next?.at > now;
  const at = official ? next.at : nextSlot(game, now);
  const remaining = Math.ceil((at - now) / 1000);
  const countdown = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  return (
    <span className={official ? 'upcoming draw-time' : 'draw-time estimated'}>
      <Clock3 size={15} />
      <span className="draw-label"><strong>{official ? 'Kỳ #' + next.id : 'Lịch dự kiến'}</strong>
        <span>{drawTime(at)} (VN)</span>
      </span>
      <b aria-label="Thời gian còn lại">{countdown}</b>
    </span>
  );
}

export function Updates({live, game}) {
  const {auto, loading, error, drawing, result, advanced, offline} = live;
  const message = offline
    ? 'Mất kết nối'
    : error
      ? live.waiting
        ? 'Chưa xác nhận được kỳ #' + live.waiting
        : result
          ? 'Giữ kết quả đã xác nhận lúc'
          : 'Đang dùng dữ liệu kho'
      : drawing
        ? live.inProgress || !live.waiting
          ? 'Đang quay · chờ xác nhận'
          : 'Đang chờ kết quả #' + live.waiting
        : loading
          ? 'Đang kiểm tra Vietlott…'
          : result
            ? advanced
              ? (result.mirrored ? 'Đã đồng bộ bản lưu #' : 'Đã cập nhật #') + result.recent[0].id + ' lúc'
              : 'Đã kiểm tra'
            : 'Dữ liệu kho';
  return (
    <div className="updates">
      {!import.meta.env.SSR && <NextDraw game={game} next={result?.next} />}
      <div className="sync-status">
      <span className="check-status" role="status">
        <i className={error || offline ? 'warning' : result && !drawing ? 'good' : ''} />
        {message}{' '}
        {result && !offline && !loading && !drawing && !live.waiting && clock.format(result.checked)}
      </span>
      {auto && live.retryAt && !offline && <RetryCountdown at={live.retryAt} />}
      </div>
      <div className="update-buttons">
        <button
          onClick={live.toggle}
          title={auto ? 'Tạm dừng tự cập nhật' : 'Bật tự cập nhật theo lịch quay'}
          aria-pressed={auto}
          aria-label="Tự động cập nhật"
        >
          {auto ? <Pause size={14} /> : <Play size={14} />}
          <span>{auto ? 'Tự động' : 'Đã dừng'}</span>
        </button>
        <button aria-label="Làm mới" title="Làm mới" onClick={live.refresh} disabled={loading || offline} className={loading ? 'checking' : ''}>
          <RefreshCw size={15} />
          <span>Làm mới</span>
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
