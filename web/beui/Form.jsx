import React, {useEffect} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import './form.css';

export function Button({className = '', children, ...props}) {
  const reduce = useReducedMotion();
  return <motion.button type="button" className={'be-button ' + className}
    whileTap={reduce || props.disabled ? undefined : {scale: .97}} {...props}>
    {children}
  </motion.button>;
}

export function TextArea(props) {
  return <textarea className="be-textarea" {...props} />;
}

export function Toast({message, dismiss}) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => dismiss(''), 4500);
    return () => clearTimeout(timer);
  }, [message, dismiss]);
  if (import.meta.env.SSR) return null;
  return createPortal(
    <div role="status" aria-live="polite" className="be-toast-region">
      <AnimatePresence>
        {message && <motion.div className="be-toast" key={message}
          initial={{opacity: 0, y: reduce ? 0 : 10}} animate={{opacity: 1, y: 0}}
          exit={{opacity: 0}} transition={{duration: reduce ? 0 : .16}}>
          {message}
          <button type="button" aria-label="Đóng thông báo" onClick={() => dismiss('')}>×</button>
        </motion.div>}
      </AnimatePresence>
    </div>, document.body
  );
}
