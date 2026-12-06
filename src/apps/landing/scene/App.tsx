import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ArrivalPhase from './phases/ArrivalPhase';
import TransitionPhase from './phases/TransitionPhase';
import MainPhase from './phases/MainPhase';
import ScrollNavDrive from './scroll/ScrollNavDrive';
import WarpOverlay from './nav/WarpOverlay';
import {
  dispatchSceneReady,
  setBodyScenePhase,
  setRbAmbientMode,
} from './bridge/legacyBridge';
import { applyNavRenderModeToDocument, isMetaballNavActive } from './navRenderMode';
import { mountWarpNavGlobal } from './nav/warpNav';
import { waitForScenePrewarm } from './prewarm/scenePrewarm';

export type ScenePhase = 'arrival' | 'entering' | 'main';

const ENTERED_KEY = 'errl_entered_v1';

function readSkipArrival(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('skipIntro') === '1') return true;
    if (params.get('intro') === '1') return false;
  } catch (_) {}
  return true;
}

function markEntered() {
  try {
    sessionStorage.setItem(ENTERED_KEY, '1');
  } catch (_) {}
}

export default function App() {
  const skipArrival = readSkipArrival();
  const [phase, setPhase] = useState<ScenePhase>(() => (skipArrival ? 'main' : 'arrival'));
  const [prewarmReady, setPrewarmReady] = useState(false);
  const root = document.getElementById('errl-scene-root');

  useEffect(() => {
    applyNavRenderModeToDocument();
    mountWarpNavGlobal();
    if (skipArrival && isMetaballNavActive()) {
      document.body.classList.add('errl-scene-booting');
    }
    waitForScenePrewarm().then(() => setPrewarmReady(true));
    if (skipArrival) {
      document.body.classList.add('errl-nav-intro-done');
      window.dispatchEvent(new CustomEvent('errl:nav-intro-done'));
    }
  }, [skipArrival]);

  useEffect(() => {
    setBodyScenePhase(phase);
    const el = document.getElementById('errl-scene-root');
    if (el) {
      el.classList.toggle('errl-scene-root--interactive', phase !== 'main');
      el.setAttribute('aria-hidden', phase === 'main' ? 'true' : 'false');
    }
    if (phase === 'main') {
      applyNavRenderModeToDocument();
      setRbAmbientMode();
      dispatchSceneReady();
    }
  }, [phase]);

  useEffect(() => {
    if (phase === 'main') return;
    const idle =
      typeof requestIdleCallback === 'function'
        ? requestIdleCallback
        : (cb: () => void) => setTimeout(cb, 1);
    idle(() => {
      if (typeof (window as Window & { errlGLSetOverlay?: unknown }).errlGLSetOverlay === 'undefined') {
        /* legacy layers load via index scripts */
      }
    });
  }, [phase]);

  const handleEnter = useCallback(() => {
    markEntered();
    setPhase('entering');
  }, []);

  const handleTransitionComplete = useCallback(() => {
    setPhase('main');
  }, []);

  if (!root) return null;

  const showMainPhase =
    isMetaballNavActive() && (phase === 'arrival' || phase === 'entering' || phase === 'main');

  return createPortal(
    <>
      {phase === 'arrival' ? <ArrivalPhase onEnter={handleEnter} enterReady={prewarmReady} /> : null}
      {phase === 'entering' ? <TransitionPhase onComplete={handleTransitionComplete} /> : null}
      {showMainPhase ? <MainPhase /> : null}
      {phase === 'main' && prewarmReady ? <ScrollNavDrive active /> : null}
      {phase === 'main' ? <WarpOverlay /> : null}
    </>,
    root,
  );
}
