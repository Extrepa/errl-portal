import { useEffect, useRef, useState } from 'react';
import { pointerRippleAt } from '../bridge/legacyBridge';

type Props = {
  onEnter: () => void;
  enterReady?: boolean;
};

export default function ArrivalPhase({ onEnter, enterReady = false }: Props) {
  const [errlVisible, setErrlVisible] = useState(false);
  const [enterVisible, setEnterVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const enterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setErrlVisible(true);
        setEnterVisible(true);
        return;
      }
    } catch (_) {}
    const t1 = window.setTimeout(() => setErrlVisible(true), 400);
    const t2 = window.setTimeout(() => setEnterVisible(true), 800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const handleEnter = () => {
    if (!enterReady) return;
    setExiting(true);
    window.setTimeout(onEnter, 400);
  };

  const canEnter = enterReady && enterVisible;

  return (
    <div className={`errl-arrival${exiting ? ' errl-arrival--exiting' : ''}`} role="presentation">
      <img
        className={`errl-arrival__errl${errlVisible ? ' errl-arrival__errl--visible' : ''}${!enterReady && errlVisible ? ' errl-arrival__errl--loading' : ''}`}
        src="./shared/assets/portal/L4_Central/errl-body-with-limbs.svg"
        alt=""
        aria-hidden
        draggable={false}
      />
      {!enterReady && enterVisible ? (
        <p className="errl-arrival__status" aria-live="polite">
          Loading scene…
        </p>
      ) : null}
      <button
        ref={enterRef}
        type="button"
        className={`errl-arrival__enter${canEnter ? ' errl-arrival__enter--visible' : ''}${!enterReady ? ' errl-arrival__enter--waiting' : ''}`}
        onClick={handleEnter}
        disabled={!canEnter}
        aria-disabled={!canEnter}
        onMouseMove={(e) => pointerRippleAt(e.clientX, e.clientY)}
        onFocus={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          pointerRippleAt(r.left + r.width / 2, r.top + r.height / 2);
        }}
      >
        Enter
      </button>
    </div>
  );
}
