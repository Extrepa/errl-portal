import { useEffect } from 'react';
import { getSculpture, subscribeSceneControls } from '../bridge/sceneControls';
import {
  mountScrollNavDrive,
  setScrollNavEnabled,
  setScrollNavInfluence,
  subscribeScrollNav,
  unmountScrollNavDrive,
} from './scrollBridge';
import { applyScrollChapter } from './scrollChapters';

type Props = {
  active: boolean;
};

/** Wheel / touch scroll directly drives DOM nav bubble orbit & chapters via scrollBridge. */
export default function ScrollNavDrive({ active }: Props) {
  useEffect(() => {
    if (!active) {
      unmountScrollNavDrive();
      return;
    }

    const teardown = mountScrollNavDrive({
      influence: getSculpture().scrollInfluence,
      enabled: true,
    });
    const unsubScene = subscribeSceneControls((s) => {
      setScrollNavInfluence(s.sculpture.scrollInfluence);
    });
    const unsubScroll = subscribeScrollNav((st) => {
      applyScrollChapter(st.progress);
    });

    return () => {
      unsubScroll();
      unsubScene();
      teardown();
      setScrollNavEnabled(true);
    };
  }, [active]);

  return null;
}
