// Local implementation of the beUI Animated Select interaction pattern.
import React, {useId, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {Check, ChevronDown, Search} from 'lucide-react';
import './select.css';

export function Select({label, value, options, onChange, searchable = false, searchLabel = "Lọc bộ số", placeholder = "Nhập số…", inputMode = "numeric", emptyText = "Không tìm thấy bộ số"}) {
  const id = useId();
  const trigger = useRef(null);
  const popup = useRef(null);
  const list = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const selected = options.findIndex(o => o.value === value);
  const shown = query ? options.filter(o => o.label.includes(query)) : options;
  const current = Math.min(active, shown.length - 1);

  function show() {
    setQuery('');
    setActive(Math.max(0, selected));
    setOpen(true);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  function choose(option) {
    if (option) {
      close();
      // Choosing the current suggested number explicitly pins it across periods.
      onChange(option.value);
    }
  }
  function keys(e) {
    if (e.nativeEvent.isComposing) return;
    switch (e.key) {
      case 'Escape': close(); break;
      case 'Tab': close(); return;
      case 'Enter': choose(shown[current]); break;
      case ' ': if (searchable) return; choose(shown[current]); break;
      case 'ArrowDown': setActive((current + 1) % (shown.length || 1)); break;
      case 'ArrowUp': setActive(current > 0 ? current - 1 : Math.max(0, shown.length - 1)); break;
      case 'Home': setActive(0); break;
      case 'End': setActive(Math.max(0, shown.length - 1)); break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  useLayoutEffect(() => {
    if (!open) return;
    const menu = popup.current;
    const viewport = window.visualViewport;
    function position() {
      const box = trigger.current.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const width = Math.min(Math.max(box.width, searchable ? 220 : 194), innerWidth - 24);
      const above = bottom - box.bottom < 260 && box.top - top > bottom - box.bottom;
      Object.assign(menu.style, {
        width: width + 'px',
        left: Math.max(12, Math.min(box.right - width, innerWidth - width - 12)) + 'px',
        maxHeight: Math.min(336, Math.max(80, (above ? box.top - top : bottom - box.bottom) - 16)) + 'px',
        top: above ? 'auto' : box.bottom + 6 + 'px',
        bottom: above ? innerHeight - box.top + 6 + 'px' : 'auto',
        transformOrigin: above ? 'bottom' : 'top',
      });
    }
    function outside(e) {
      if (!menu.contains(e.target) && !trigger.current.contains(e.target)) setOpen(false);
    }
    position();
    (menu.querySelector('input') ?? list.current).focus({preventScroll:true});
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = list.current;
    const item = el.children[current];
    if (!item) return;
    if (item.offsetTop < el.scrollTop) el.scrollTop = item.offsetTop;
    if (item.offsetTop + item.offsetHeight > el.scrollTop + el.clientHeight)
      el.scrollTop = item.offsetTop + item.offsetHeight - el.clientHeight;
  }, [open, current, query]);

  const descendant = current < 0 ? undefined : id + '-' + current;
  return (
    <>
      <button type="button" className="be-select" ref={trigger} aria-label={label}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
        value={value} onClick={() => open ? close() : show()}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); }
        }}>
        <span>{options[selected]?.label ?? label}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {!import.meta.env.SSR && createPortal(
        <AnimatePresence>
          {open && (
            <motion.div key={id} className="be-menu" ref={popup} onKeyDown={keys}
              initial={{opacity:0, scale:.96}} animate={{opacity:1, scale:1}}
              exit={{opacity:0, scale:.97, pointerEvents:'none'}}
              transition={{duration:reduce ? 0 : .15}}>
              {searchable && (
                <div className="be-search">
                  <Search size={16} />
                  <input role="combobox" aria-label={searchLabel} placeholder={placeholder}
                    aria-controls={id} aria-expanded="true" aria-autocomplete="list"
                    aria-activedescendant={descendant} inputMode={inputMode} autoComplete="off"
                    value={query} onChange={e => {setQuery(e.target.value.trim()); setActive(0);}} />
                </div>
              )}
              <div ref={list} id={id} role="listbox" aria-label={label}
                tabIndex={-1} aria-activedescendant={searchable ? undefined : descendant}>
                {shown.map((option,i) => (
                  <div key={option.value} id={id + '-' + i} role="option"
                    aria-selected={value === option.value} data-active={i === current}
                    onPointerMove={e => {if (e.pointerType === 'mouse' && current !== i) setActive(i);}}
                    onMouseDown={e => e.preventDefault()} onClick={() => choose(option)}>
                    {option.label}{value === option.value && <Check size={16} aria-hidden="true" />}
                  </div>
                ))}
              </div>
              {!shown.length && <div role="status">{emptyText}</div>}
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
