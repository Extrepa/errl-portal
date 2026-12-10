export const SCENE_PREWARM_EVENT = 'errl:scene-prewarm-ready';

let prewarmDone = false;

export function isScenePrewarmReady(): boolean {
  return prewarmDone;
}

/** DOM nav requires no shader prewarm — mark ready immediately. */
export function waitForScenePrewarm(): Promise<void> {
  if (prewarmDone) return Promise.resolve();
  prewarmDone = true;
  document.body.classList.remove('errl-scene-booting', 'errl-scene-prewarm');
  document.body.classList.add('errl-scene-prewarm-ready');
  window.dispatchEvent(new CustomEvent(SCENE_PREWARM_EVENT));
  return Promise.resolve();
}
