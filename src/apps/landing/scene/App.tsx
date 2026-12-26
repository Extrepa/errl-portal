import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ScrollNavDrive from './scroll/ScrollNavDrive';
import WarpOverlay from './nav/WarpOverlay';
import {
  dispatchSceneReady,
  setBodyScenePhase,
} from './bridge/legacyBridge';
import { applyNavRenderModeToDocument } from './navRenderMode';
import { mountWarpNavGlobal } from './nav/warpNav';
import { waitForScenePrewarm } from './prewarm/scenePrewarm';

export type ScenePhase = 'main';

export default function App() {
  const [prewarmReady, setPrewarmReady] = useState(false);
  const root = document.getElementById('errl-scene-root');

  useEffect(() => {
    applyNavRenderModeToDocument();
    mountWarpNavGlobal();
    setBodyScenePhase('main');
    const el = document.getElementById('errl-scene-root');
    if (el) {
      el.classList.remove('errl-scene-root--interactive');
      el.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.add('errl-nav-intro-done');
    window.dispatchEvent(new CustomEvent('errl:nav-intro-done'));
    dispatchSceneReady();
    waitForScenePrewarm().then(() => setPrewarmReady(true));
  }, []);

  if (!root) return null;

  return createPortal(
    <>
      {prewarmReady ? <ScrollNavDrive active /> : null}
      <WarpOverlay />
    </>,
    root,
  );
}
