import { useEffect } from 'react';
import gsap from 'gsap';

type Props = {
  onComplete: () => void;
};

export default function TransitionPhase({ onComplete }: Props) {
  useEffect(() => {
    let killed = false;
    let tl: gsap.core.Timeline | null = null;

    const run = async () => {
      const reduced =
        document.body.classList.contains('reduced-motion') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const scene = document.querySelector('.scene-layer') as HTMLElement | null;
      const errl = document.getElementById('errl');

      if (reduced || !scene) {
        if (scene) scene.style.opacity = '1';
        window.dispatchEvent(new CustomEvent('errl:nav-intro-done'));
        document.body.classList.add('errl-nav-intro-done');
        if (!killed) onComplete();
        return;
      }

      window.dispatchEvent(new CustomEvent('errl:nav-snap-intro'));
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      if (killed) return;

      const legacyBubbles = Array.from(
        document.querySelectorAll('#navOrbit .bubble, #navOrbitBehind .bubble'),
      );

      gsap.set(scene, { opacity: 0, y: 10 });
      if (errl) gsap.set(errl, { opacity: 0, scale: 0.94 });
      if (legacyBubbles.length) {
        gsap.set(legacyBubbles, { opacity: 0, scale: 0.9 });
      }

      tl = gsap.timeline({
        onComplete: () => {
          window.dispatchEvent(new CustomEvent('errl:nav-intro-done'));
          document.body.classList.add('errl-nav-intro-done');
          if (!killed) onComplete();
        },
      });

      tl.to(scene, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 0);
      if (errl) tl.to(errl, { opacity: 1, scale: 1, duration: 1.1, ease: 'power2.out' }, 0.12);

      if (legacyBubbles.length) {
        tl.to(
          legacyBubbles,
          {
            opacity: 1,
            scale: 1,
            duration: 0.75,
            stagger: 0.07,
            ease: 'power2.out',
          },
          0.28,
        );
      } else {
        tl.call(() => {}, [], 0.9);
      }
    };

    run();

    return () => {
      killed = true;
      tl?.kill();
    };
  }, [onComplete]);

  return null;
}
