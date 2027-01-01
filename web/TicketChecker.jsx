import {motion, useReducedMotion} from 'motion/react';
import {Select} from './beui/Select.jsx';
import {BouncyAccordion} from './beui/BouncyAccordion.jsx';
import {Button, TextArea, Toast} from './beui/Form.jsx';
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
  const reduce = useReducedMotion();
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
    <motion.section initial={reduce ? false : {opacity:0, y:-8}}
      animate={{opacity:1, y:0}} transition={{duration:reduce ? 0 : .2}}
      ref={panel} tabIndex={-1} className="panel ticket-check" aria-label="Dò vé">
      <div className="ticket-actions">
        <h2>Dò vé · {games[game][0]}</h2>
        <Button onClick={close}>Đóng</Button>
      </div>
      <div className="ticket-grid">
        <div>
          <b>Kỳ quay · {recent.length} kỳ gần nhất</b>
          <Select label="Chọn kỳ quay" value={id} searchable inputMode="text"
            emptyText="Không tìm thấy kỳ quay" searchLabel="Tìm kỳ quay" placeholder="Mã kỳ hoặc ngày dd/mm"
            options={[
              ...(!draw ? [{value:id, label:'#' + id + ' · Ngoài danh sách'}] : []),
              ...recent.map(d => ({
                value:d.id,
                label:['#' + d.id, day(d), d.time, saved[d.id] && 'Đã lưu'].filter(Boolean).join(' · '),
              })),
            ]}
            onChange={value => {select(value); change(text);}} />
          {draw ? <Results game={game} values={draw.values} full /> :
            <p role="alert">Kỳ đã chọn không còn trong danh sách. Hãy chọn lại kỳ.</p>}
          <p>Mỗi dòng là một lượt cơ bản 10.000 ₫. Không áp dụng vé bao.</p>
          {game === 'lotto535' && <p>Nhập số đặc biệt cuối cùng sau 5 số chính.</p>}
          {game === 'power655' && <p>Chỉ nhập 6 số trên vé. Số đặc biệt do Vietlott quay.</p>}
          {game === 'bingo18' && <p>Nhập một kiểu mỗi dòng, ví dụ số 4, đôi 4, ba 4, ba bất kỳ, tổng 12, nhỏ, hòa hoặc lớn.</p>}
        </div>
        <div>
          <label>Vé của bạn · mỗi bộ một dòng
            <TextArea rows={4} maxLength={5000} spellCheck={false} value={text}
              placeholder={examples[game]} onChange={e => change(e.target.value)} />
          </label>
          <div className="ticket-actions">
            <Button className="ticket-primary" disabled={!draw || !text.trim()} onClick={() => submit(true)}>Dò kết quả</Button>
            <Button disabled={!draw || !text.trim()} onClick={() => save(false)}>{saved[id] ? 'Cập nhật bản lưu' : 'Lưu vé'}</Button>
            {saved[id] && <>
              <Button onClick={() => change(saved[id])}>Mở vé đã lưu</Button>
              <Button onClick={() => save(true)}>Xóa bản lưu</Button>
            </>}
          </div>
          <p>Vé chỉ lưu trong trình duyệt này theo từng trò và kỳ quay.</p>
          <Toast message={message} dismiss={notify} />
        </div>
      </div>
      {rows.length > 0 && <div aria-live="polite">
        <h3>Kết quả dò · #{id}</h3>
        <div className="ticket-total">
          <span>{uncertain ? 'Tạm cộng phần đã tính được' : 'Tổng thưởng ước tính'}</span>
          <strong>{money(total)}</strong>
        </div>
        <BouncyAccordion className="ticket-rows" defaultValue="line-0"
          items={rows.map((row,i) => ({
            id: 'line-' + i,
            title: <span className="ticket-summary">
              <span>Dòng {i+1}</span>
              {row.error ? <span role="alert">{row.error}</span> : <>
                <span>{row.prizes.length ? row.prizes.join(' + ') : 'Không trúng thưởng'}</span>
                {row.amount == null ? <span>Cần đối chiếu Vietlott</span>
                  : row.amount > 0 && <strong>{money(row.amount)}</strong>}
              </>}
            </span>,
            description: row.error ? <p>Kiểm tra lại dòng {i+1} trong ô nhập vé.</p> : <>
              <div className="ticket-numbers">{row.numbers.map((n,j) => <React.Fragment key={j}>
                {game === 'lotto535' && j===5 && '+'}
                <span className={row.marks[j]}>{n}</span>
              </React.Fragment>)}</div>
              <p>{row.reason}</p>
            </>,
          }))} />
        {uncertain && <p>Chưa tính các dòng lỗi, quỹ thưởng chia theo kỳ hoặc trường hợp cần đối chiếu.</p>}
        <p>Mức cơ bản trước thuế, chưa điều chỉnh chia giải hay giới hạn trả thưởng. Hãy đối chiếu kết quả chính thức của Vietlott.</p>
      </div>}
    </motion.section>
  );
}
