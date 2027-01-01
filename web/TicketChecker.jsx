import React, {useEffect, useRef, useState} from 'react';
import {games} from '../src/catalog.js';
import {checkTicket, examples} from '../src/tickets.mjs';
import './tickets.css';

const money = value => value.toLocaleString('vi-VN') + ' ₫';
const day = d => d.date.split('-').reverse().join('/');
const lines = text => text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

export function TicketChecker({game, recent, initial, Results, close}) {
  const [id, select] = useState(initial || recent[0].id);
  const [text, edit] = useState('');
  const [submitted, submit] = useState(false);
  const [message, notify] = useState('');
  const [saved, setSaved] = useState({});
  const panel = useRef(null);
  const key = 'vietlott:tickets:1:' + game;
  const draw = recent.find(d => d.id === id);
  useEffect(() => {
    panel.current.focus();
    panel.current.scrollIntoView({block:'start'});
    try {
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      if (data && typeof data === 'object' && !Array.isArray(data))
        setSaved(Object.fromEntries(Object.entries(data).filter(([k,v]) => /^\d+$/.test(k) && typeof v === 'string')));
    } catch { notify('Không đọc được vé lưu trên thiết bị. Bạn vẫn có thể dò vé.'); }
  }, [key]);
  function change(value) {
    edit(value);
    submit(false);
    notify('');
  }
  function save(remove) {
    const next = {...saved};
    if (remove) delete next[id];
    else next[id] = text;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      notify(remove ? 'Đã xóa bản lưu.' : 'Đã lưu trên thiết bị cho kỳ #' + id);
    } catch { notify('Không thể ghi vào bộ nhớ trình duyệt.'); }
  }
  const rows = draw && submitted ? lines(text).map(line => {
    try { return checkTicket(game, line, draw.values); }
    catch (e) { return {error:e.message}; }
  }) : [];
  const uncertain = rows.some(r => r.amount == null);
  const total = rows.reduce((sum,r) => sum + (r.amount ?? 0),0);
  return (
    <section ref={panel} tabIndex={-1} className="panel ticket-check" aria-label="Dò vé">
      <div className="ticket-actions">
        <h2>Dò vé · {games[game][0]}</h2>
        <button onClick={close}>Đóng</button>
      </div>
      <div className="ticket-grid">
        <div>
          <label>Kỳ quay · {recent.length} kỳ gần nhất
            <select value={id} onChange={e => {select(e.target.value); change(text);}}>
              {!draw && <option value={id}>#{id} · Ngoài danh sách</option>}
              {recent.map(d => <option key={d.id} value={d.id}>
                #{d.id} · {day(d)} {d.time || ''}{saved[d.id] ? ' · Đã lưu' : ''}
              </option>)}
            </select>
          </label>
          {draw ? <Results game={game} values={draw.values} full /> :
            <p role="alert">Kỳ đã chọn không còn trong danh sách. Hãy chọn lại kỳ.</p>}
          <p>Mỗi dòng là một lượt cơ bản 10.000 ₫. Không áp dụng vé bao.</p>
          {game === 'lotto535' && <p>Nhập số đặc biệt cuối cùng sau 5 số chính.</p>}
          {game === 'power655' && <p>Chỉ nhập 6 số trên vé. Số đặc biệt do Vietlott quay.</p>}
          {game === 'bingo18' && <p>Nhập một kiểu mỗi dòng, ví dụ số 4, đôi 4, ba 4, ba bất kỳ, tổng 12, nhỏ, hòa hoặc lớn.</p>}
        </div>
        <div>
          <label>Vé của bạn · mỗi bộ một dòng
            <textarea rows={4} maxLength={5000} spellCheck={false} value={text}
              placeholder={examples[game]} onChange={e => change(e.target.value)} />
          </label>
          <div className="ticket-actions">
            <button className="ticket-primary" disabled={!draw || !text.trim()} onClick={() => submit(true)}>Dò kết quả</button>
            <button disabled={!draw || !text.trim()} onClick={() => save(false)}>{saved[id] ? 'Cập nhật bản lưu' : 'Lưu vé'}</button>
            {saved[id] && <>
              <button onClick={() => change(saved[id])}>Mở vé đã lưu</button>
              <button onClick={() => save(true)}>Xóa bản lưu</button>
            </>}
          </div>
          <p role="status">{message || 'Vé chỉ lưu trong trình duyệt này theo từng trò và kỳ quay.'}</p>
        </div>
      </div>
      {rows.length > 0 && <div aria-live="polite">
        <h3>Kết quả dò · #{id}</h3>
        {rows.map((row,i) => <article key={i}>
          <b>Dòng {i+1}</b>
          {row.error ? <p role="alert">{row.error}</p> : <>
            <div className="ticket-numbers">{row.numbers.map((n,j) => <React.Fragment key={j}>
              {game === 'lotto535' && j===5 && '+'}
              <span className={row.marks[j]}>{n}</span>
            </React.Fragment>)}</div>
            <p>{row.reason}</p>
            <strong>{row.prizes.length ? row.prizes.join(' + ') : 'Không trúng thưởng'}
              {row.amount == null ? ' · Cần đối chiếu Vietlott' : row.amount > 0 ? ' · ' + money(row.amount) : ''}
            </strong>
          </>}
        </article>)}
        <h3>{uncertain ? 'Tạm cộng phần đã tính được' : 'Tổng thưởng ước tính'} · {money(total)}</h3>
        {uncertain && <p>Chưa tính các dòng lỗi, quỹ thưởng chia theo kỳ hoặc trường hợp cần đối chiếu.</p>}
        <p>Mức cơ bản trước thuế, chưa điều chỉnh chia giải hay giới hạn trả thưởng. Hãy đối chiếu kết quả chính thức của Vietlott.</p>
      </div>}
    </section>
  );
}
