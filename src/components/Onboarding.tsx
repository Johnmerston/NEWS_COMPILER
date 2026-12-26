import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check } from 'lucide-react';
import { BrandMark } from './BrandMark';

export function Onboarding({ onDismiss }: { onDismiss: () => void }) {
  const reduceMotion = useReducedMotion() ?? false;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone));

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <motion.div
      className="onboarding-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: 0.22 }}
    >
      <motion.div
        className="onboarding-panel"
        initial={reduceMotion ? false : { y: 18, scale: 0.985 }}
        animate={{ y: 0, scale: 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div className="onboarding-top">
          <span className="onboarding-brand">
            <BrandMark size={24} />
            <span>NEWS COMPILER</span>
          </span>
          <span className="onboarding-edition">KOVAI EDITION</span>
        </div>

        <div className="onboarding-copy">
          <p className="onboarding-kicker">ONE SCREEN · ZERO SCROLL</p>
          <h1 id="onboarding-title" className="onboarding-title">
            The news, <em>compiled.</em>
            <br />
            Not forwarded.
          </h1>
          <p className="onboarding-lede">
            One story per screen, from publisher feeds only. Tamil is translated and labelled. Every card links to the
            original.
          </p>
        </div>

        <div className="gesture-board" aria-label="How to navigate">
          <div className="gesture-row">
            <div className="mini-deck" aria-hidden="true">
              <span className="mini-card mini-card--back" />
              <motion.span
                className="mini-card mini-card--front"
                animate={reduceMotion ? undefined : { x: [0, 9, 0, -9, 0] }}
                transition={reduceMotion ? undefined : { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
              />
              <span className="mini-arrows mini-arrows--h">
                <ArrowLeft size={13} strokeWidth={2.6} />
                <ArrowRight size={13} strokeWidth={2.6} />
              </span>
            </div>
            <div className="gesture-text">
              <strong>Swipe left or right</strong>
              <span>Next or previous story</span>
            </div>
          </div>
          <div className="gesture-row">
            <div className="mini-stack" aria-hidden="true">
              <span className="mini-stack-card mini-stack-card--one" />
              <span className="mini-stack-card mini-stack-card--two" />
              <span className="mini-stack-card mini-stack-card--three" />
              <motion.span
                className="mini-stack-arrows"
                animate={reduceMotion ? undefined : { y: [0, -5, 0, 5, 0] }}
                transition={reduceMotion ? undefined : { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
              >
                <ArrowUp size={13} strokeWidth={2.6} />
                <ArrowDown size={13} strokeWidth={2.6} />
              </motion.span>
            </div>
            <div className="gesture-text">
              <strong>Swipe up or down</strong>
              <span>Change section — Local, State, India, World…</span>
            </div>
          </div>
        </div>

        <ul className="onboarding-trust">
          <li>
            <Check size={13} strokeWidth={3} aria-hidden="true" />
            <span>No WhatsApp or Instagram forwards</span>
          </li>
          <li>
            <Check size={13} strokeWidth={3} aria-hidden="true" />
            <span>No AI-written summaries</span>
          </li>
          <li>
            <Check size={13} strokeWidth={3} aria-hidden="true" />
            <span>Source, byline and time on every story</span>
          </li>
        </ul>

        <div className="onboarding-footer">
          <button ref={buttonRef} type="button" className="btn btn--primary onboarding-start" onClick={onDismiss}>
            Start reading
            <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <p className="onboarding-tip">
            {standalone
              ? 'Refreshes automatically when the compiler publishes a new snapshot.'
              : 'On iPhone: tap Share, then “Add to Home Screen” for the full-screen deck.'}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}
