// JSX adaptation of https://beui.dev/r/bouncy-accordion.json (MIT, see LICENSE).
// Server output stays operable on the script-free archive and before startup.
import React, {useId, useLayoutEffect, useRef, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import './accordion.css';

const rowSpring = {type: 'spring', duration: 0.55, bounce: 0.38};
const openSpring = {type: 'spring', duration: 0.58, bounce: 0.32};
const chevronSpring = {type: 'spring', duration: 0.42, bounce: 0.28};
const fade = {duration: 0.18, ease: [0.16, 1, 0.3, 1]};
const instant = {duration: 0};

function Label({item}) {
  return (
    <>
      {item.icon && (
        <span className="be-icon" aria-hidden="true">
          {item.icon}
        </span>
      )}
      <span className="be-title">{item.title}</span>
    </>
  );
}

function Row({item, id, open, first, last, separated, reduce, toggle}) {
  const body = useRef(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = body.current;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const panel = reduce ? instant : open ? openSpring : rowSpring;
  const layout = reduce ? instant : {layout: panel};
  const top = first ? 18 : 0;
  const bottom = last ? 18 : 0;
  return (
    <motion.div
      layout={reduce ? false : 'position'}
      initial={false}
      style={{marginTop: separated ? 12 : 0}}
      transition={reduce ? instant : rowSpring}
    >
      <motion.div
        className={'be-card ' + item.id}
        data-state={open ? 'open' : 'closed'}
        initial={false}
        layout={!reduce}
        animate={{
          borderTopLeftRadius: top,
          borderTopRightRadius: top,
          borderBottomLeftRadius: bottom,
          borderBottomRightRadius: bottom,
        }}
        transition={reduce ? instant : {...rowSpring, layout: panel}}
      >
        <motion.button
          type="button"
          className="be-trigger"
          id={id + '-trigger'}
          layout={!reduce}
          transition={layout}
          aria-expanded={open}
          aria-controls={id + '-content'}
          onClick={toggle}
        >
          <Label item={item} />
          <motion.span
            className="be-chevron"
            aria-hidden="true"
            initial={false}
            animate={{rotate: open ? 180 : 0}}
            transition={reduce ? instant : chevronSpring}
          >
            <ChevronDown size={17} />
          </motion.span>
        </motion.button>
        {/* One pixel keeps a finite layout scale when the closing spring runs. */}
        <motion.section
          className="be-content"
          id={id + '-content'}
          aria-labelledby={id + '-trigger'}
          aria-hidden={!open}
          inert={!open}
          initial={false}
          layout={!reduce}
          style={{height: open ? height || 'auto' : 1, originY: 0}}
          transition={panel}
        >
          <motion.div
            className="be-body"
            ref={body}
            layout={!reduce}
            initial={false}
            animate={{opacity: open ? 1 : 0}}
            transition={reduce ? instant : {...fade, layout: panel}}
          >
            {item.description}
          </motion.div>
        </motion.section>
      </motion.div>
    </motion.div>
  );
}

export function BouncyAccordion({items, defaultValue = null, className = ''}) {
  const base = useId();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(defaultValue);
  const index = items.findIndex((item) => item.id === active);
  return (
    <div className={'be-accordion ' + className}>
      {items.map((item, i) => {
        const open = i === index;
        if (import.meta.env.SSR)
          return (
            <details key={item.id} name={base} className={'be-card ' + item.id} open={open}>
              <summary className="be-trigger">
                <Label item={item} />
                <span className="be-chevron" aria-hidden="true">
                  <ChevronDown size={17} />
                </span>
              </summary>
              <div className="be-body">{item.description}</div>
            </details>
          );
        const previousOpen = i - 1 === index;
        return (
          <Row
            key={item.id}
            id={base + '-' + item.id}
            item={item}
            open={open}
            reduce={reduce}
            first={open || i === 0 || previousOpen}
            last={open || i === items.length - 1 || index === i + 1}
            separated={i > 0 && (open || previousOpen)}
            toggle={() => setActive(open ? null : item.id)}
          />
        );
      })}
    </div>
  );
}
