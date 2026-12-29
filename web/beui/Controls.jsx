// Adapted from https://beui.dev/r/switch.json and https://beui.dev/r/tabs.json
// Controlled, silent JSX components with local CSS. See LICENSE.
import React, {useId, useState} from 'react';
import {motion, MotionConfig, useReducedMotion} from 'motion/react';

const thumb = {type: 'spring', stiffness: 800, damping: 80, mass: 4};
const glide = {type: 'spring', stiffness: 245, damping: 36, mass: 1.2};

export function Switch({checked, onCheckedChange, label}) {
  const id = useId();
  const reduce = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  return (
    <MotionConfig transition={reduce ? {duration: 0} : thumb}>
      <span className="switch">
        <motion.button
          type="button"
          role="switch"
          id={id}
          aria-checked={checked}
          onClick={() => onCheckedChange(!checked)}
          initial={false}
          onPointerDown={() => setPressed(true)}
          onPointerUp={() => setPressed(false)}
          onPointerCancel={() => setPressed(false)}
          onPointerLeave={() => setPressed(false)}
        >
          <motion.span layout animate={{scale: pressed && !reduce ? 0.9 : 1}} />
        </motion.button>
        <label htmlFor={id}>{label}</label>
      </span>
    </MotionConfig>
  );
}

// Navigation uses crawlable links. In-page filters retain radio semantics and roving focus.
export function Tabs({label, items, value, onChange, links}) {
  const layoutId = useId();
  const reduce = useReducedMotion();
  const pill = import.meta.env.SSR ? (
    <span className="pill" />
  ) : (
    <motion.span className="pill" layoutId={layoutId} transition={reduce ? {duration: 0} : glide} />
  );
  if (links)
    return (
      <div className="tabs" role="navigation" aria-label={label}>
        {items.map((item, i) => (
          <a key={item} href={links[i]} aria-current={i === value ? 'page' : undefined}>
            {i === value && pill}
            <span>{item}</span>
          </a>
        ))}
      </div>
    );
  function navigate(e, i) {
    const next = {Home: 0, End: items.length - 1, ArrowLeft: i - 1, ArrowRight: i + 1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const index = (next + items.length) % items.length;
    e.currentTarget.parentElement.children[index].focus();
    onChange(index);
  }
  return (
    <div className="tabs" role="radiogroup" aria-label={label}>
      {items.map((item, i) => (
        <button
          key={i}
          role="radio"
          aria-checked={i === value}
          tabIndex={i === value ? 0 : -1}
          onClick={() => onChange(i)}
          onKeyDown={(e) => navigate(e, i)}
        >
          {value === i && pill}
          <span>{item}</span>
        </button>
      ))}
    </div>
  );
}
