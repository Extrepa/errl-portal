/**
 * Settings Undo/Redo history stack, bundle updater, and external history hooks.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { PORTAL_LAYOUT_VERSION } from '../portal-constants.js';

const $ = (id) => document.getElementById(id);

export function createSettingsHistory({ getBundle, setBundle, applyUiSnapshot, on }) {
  const HISTORY_MAX = 25;
  const historyUndo = [];
  const historyRedo = [];
  let historyDebounce = null;
  let historyPreState = null;
  let historyReady = false;
  let lastCommittedJson = null;
  let flushAutoSyncNow = null;

  function syncHistoryButtons(){
    const undoBtn = $('settingsUndoBtn');
    const redoBtn = $('settingsRedoBtn');
    let hasPending = false;
    if (historyPreState !== null) {
      try {
        hasPending = JSON.stringify(getBundle()) !== historyPreState;
      } catch (_) {
        hasPending = false;
      }
    }
    const canUndo = historyUndo.length > 0 || hasPending;
    const canRedo = historyRedo.length > 0;
    if (undoBtn) {
      undoBtn.disabled = !canUndo;
      undoBtn.setAttribute('aria-disabled', canUndo ? 'false' : 'true');
      undoBtn.title = canUndo ? 'Undo last settings change' : 'Nothing to undo';
    }
    if (redoBtn) {
      redoBtn.disabled = !canRedo;
      redoBtn.setAttribute('aria-disabled', canRedo ? 'false' : 'true');
      redoBtn.title = canRedo ? 'Redo settings change' : 'Nothing to redo';
    }
  }

  function flushPendingHistory(){
    if (typeof flushAutoSyncNow === 'function') {
      try { flushAutoSyncNow(); } catch (_) {}
    }
    if (historyDebounce) {
      clearTimeout(historyDebounce);
      historyDebounce = null;
    }
    if (historyPreState !== null) {
      const cur = JSON.stringify(getBundle());
      if (cur !== historyPreState) {
        historyUndo.push(historyPreState);
        if (historyUndo.length > HISTORY_MAX) historyUndo.shift();
        historyRedo.length = 0;
      }
      lastCommittedJson = cur;
      historyPreState = null;
    }
    syncHistoryButtons();
  }

  function markHistoryBaseline(){
    if (historyDebounce) {
      clearTimeout(historyDebounce);
      historyDebounce = null;
    }
    historyPreState = null;
    lastCommittedJson = JSON.stringify(getBundle());
    historyReady = true;
    syncHistoryButtons();
  }

  function scheduleHistorySnapshot(beforeJson){
    if (window.__errlHistorySkip || window.__errlAutoTick || !historyReady) return;
    if (historyPreState === null) historyPreState = beforeJson;
    historyRedo.length = 0;
    syncHistoryButtons();
    clearTimeout(historyDebounce);
    historyDebounce = setTimeout(() => {
      historyDebounce = null;
      if (historyPreState !== null) {
        const cur = JSON.stringify(getBundle());
        if (cur !== historyPreState) {
          historyUndo.push(historyPreState);
          if (historyUndo.length > HISTORY_MAX) historyUndo.shift();
          historyRedo.length = 0;
        }
        lastCommittedJson = cur;
      }
      historyPreState = null;
      syncHistoryButtons();
    }, 420);
  }

  function recordExternalHistory(beforeJson, afterJson){
    if (window.__errlHistorySkip || window.__errlAutoTick) return;
    if (!historyReady) {
      lastCommittedJson = beforeJson || JSON.stringify(getBundle());
      historyReady = true;
    }
    if (beforeJson && afterJson && beforeJson !== afterJson) {
      scheduleHistorySnapshot(beforeJson);
    }
  }
  window.__errlRecordExternalHistory = recordExternalHistory;

  function updateBundle(mutator){
    const skip = !!window.__errlHistorySkip || !!window.__errlAutoTick || !historyReady;
    const before = skip ? null : (lastCommittedJson || JSON.stringify(getBundle()));
    const bundle = getBundle();
    try{ mutator && mutator(bundle); }catch(_){}
    bundle.version = Math.max(typeof bundle.version === 'number' ? bundle.version : 0, PORTAL_LAYOUT_VERSION);
    setBundle(bundle);
    const after = JSON.stringify(getBundle());
    if (!skip && before != null && after !== before) {
      scheduleHistorySnapshot(before);
    } else if (skip && historyReady) {
      lastCommittedJson = after;
    }
    return bundle;
  }

  function applyRestoredBundle(parsed){
    setBundle(parsed);
    const b = getBundle();
    applyUiSnapshot(b.ui || {});
    if (b.rb && window.__errlApplyRbBundle) window.__errlApplyRbBundle(b.rb);
    if (window.__errlApplyBubbleLabBundle) window.__errlApplyBubbleLabBundle(b.bubbleLab || null);
    if (window.__errlApplyNavLabBundle) window.__errlApplyNavLabBundle(b.nav?.lab || null);
    if (b.hue && b.hue.layers && window.__errlApplyHueLayers) window.__errlApplyHueLayers(b.hue.layers);
    if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
    if (window.__errlApplyCustomBase) window.__errlApplyCustomBase();
    if (window.__errlSyncGlMoodFromBundle) window.__errlSyncGlMoodFromBundle();
    if (window.__errlSyncZenFromBundle) window.__errlSyncZenFromBundle();
  }

  function settingsUndo(){
    flushPendingHistory();
    if (!historyUndo.length) {
      syncHistoryButtons();
      return false;
    }
    const cur = JSON.stringify(getBundle());
    const prev = historyUndo.pop();
    historyRedo.push(cur);
    try {
      window.__errlHistorySkip = true;
      applyRestoredBundle(JSON.parse(prev));
    } catch (_) {}
    delete window.__errlHistorySkip;
    lastCommittedJson = JSON.stringify(getBundle());
    syncHistoryButtons();
    return true;
  }
  function settingsRedo(){
    flushPendingHistory();
    if (!historyRedo.length) {
      syncHistoryButtons();
      return false;
    }
    const cur = JSON.stringify(getBundle());
    const next = historyRedo.pop();
    historyUndo.push(cur);
    try {
      window.__errlHistorySkip = true;
      applyRestoredBundle(JSON.parse(next));
    } catch (_) {}
    delete window.__errlHistorySkip;
    lastCommittedJson = JSON.stringify(getBundle());
    syncHistoryButtons();
    return true;
  }
  window.__errlSettingsUndo = settingsUndo;
  window.__errlSettingsRedo = settingsRedo;
  on($('settingsUndoBtn'), 'click', () => { settingsUndo(); });
  on($('settingsRedoBtn'), 'click', () => { settingsRedo(); });
  syncHistoryButtons();

  return {
    updateBundle,
    syncHistoryButtons,
    flushPendingHistory,
    markHistoryBaseline,
    scheduleHistorySnapshot,
    recordExternalHistory,
    settingsUndo,
    settingsRedo,
    isHistoryReady: () => historyReady,
    getLastCommittedJson: () => lastCommittedJson,
    setLastCommittedJson: (val) => { lastCommittedJson = val; },
    hasPendingPreState: () => historyPreState !== null,
    setFlushAutoSyncNow: (fn) => { flushAutoSyncNow = fn; },
  };
}
