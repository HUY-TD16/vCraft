import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { clamp01 } from '../scene/math';
import type { StudioThreeScene } from '../scene/studioScene';
import {
  HERO_NAVY_MARBLE_THRESHOLD,
  THEME_LUMINANCE_THRESHOLD,
  sampleFallbackTheme,
} from '../scene/themeTimeline';

const ORDERED_SECTION_IDS = [
  'proof-statement',
  'point-of-view',
  'selected-work',
  'capabilities',
  'your-move',
] as const;

function getPreferredScrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export interface UseHomeScrollSyncOptions {
  readonly sceneRef: RefObject<StudioThreeScene | null>;
  readonly fallbackStageRef: RefObject<HTMLDivElement | null>;
  readonly fallbackCardsRef: RefObject<HTMLDivElement | null>;
  readonly progressBarRef: RefObject<HTMLDivElement | null>;
  readonly finaleSectionRef: RefObject<HTMLElement | null>;
}

export function useHomeScrollSync({
  sceneRef,
  fallbackStageRef,
  fallbackCardsRef,
  progressBarRef,
  finaleSectionRef,
}: UseHomeScrollSyncOptions) {
  const [isAtFinale, setIsAtFinale] = useState(false);

  const maxScrollRef = useRef(1);
  const isMobileViewportRef = useRef(false);
  const isAtFinaleRef = useRef(false);
  const themeCacheRef = useRef({ color: '', theme: '', heroNavy: '' });

  const applyBackgroundTheme = useCallback(
    (cssColor: string, luminance: number, marbleMix = 0) => {
      const nextTheme = luminance < THEME_LUMINANCE_THRESHOLD ? 'dark' : 'light';
      const nextHeroNavy = marbleMix > HERO_NAVY_MARBLE_THRESHOLD ? 'true' : 'false';
      const cache = themeCacheRef.current;

      if (cache.color !== cssColor) {
        cache.color = cssColor;
        document.body.style.backgroundColor = cssColor;
      }
      if (cache.theme !== nextTheme) {
        cache.theme = nextTheme;
        document.documentElement.setAttribute('data-theme', nextTheme);
      }
      if (cache.heroNavy !== nextHeroNavy) {
        cache.heroNavy = nextHeroNavy;
        document.documentElement.setAttribute('data-hero-navy', nextHeroNavy);
      }
    },
    []
  );

  const resetBackgroundTheme = useCallback(() => {
    themeCacheRef.current = { color: '', theme: '', heroNavy: '' };
  }, []);

  const scrollToHash = useCallback((href: string) => {
    if (!href.startsWith('#')) return;
    const target = document.querySelector(href);
    if (!target) return;
    target.scrollIntoView({ behavior: getPreferredScrollBehavior() });
    window.history.replaceState(null, '', href);
  }, []);

  const handleBottomCueClick = useCallback(() => {
    const behavior = getPreferredScrollBehavior();
    if (isAtFinaleRef.current) {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    for (const id of ORDERED_SECTION_IDS) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top > 90) {
        el.scrollIntoView({ behavior });
        return;
      }
    }
  }, []);

  useEffect(() => {
    const measureScrollBounds = () => {
      const finaleEl = finaleSectionRef.current;
      maxScrollRef.current = finaleEl
        ? Math.max(1, finaleEl.offsetTop)
        : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      isMobileViewportRef.current = window.innerWidth <= 768;
    };

    const updateScrollState = () => {
      const p = clamp01(window.scrollY / Math.max(1, maxScrollRef.current));
      const scene = sceneRef.current;
      scene?.setScrollProgress(p);

      if (!scene?.supported && fallbackStageRef.current) {
        const fallbackTheme = sampleFallbackTheme(p);
        fallbackStageRef.current.style.setProperty(
          '--fallback-marble-opacity',
          fallbackTheme.marbleMix.toFixed(3)
        );
        applyBackgroundTheme(
          fallbackTheme.cssColor,
          fallbackTheme.luminance,
          fallbackTheme.marbleMix
        );

        if (fallbackCardsRef.current) {
          const shiftX = p > 0.68 && p < 0.86 ? -78 : -50;
          const scale = isMobileViewportRef.current ? 0.6 : 0.95;
          fallbackCardsRef.current.style.transform = `translate(${shiftX}%, -50%) scale(${scale}) rotateY(${(p - 0.5) * 18}deg)`;
        }
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${(p * 100).toFixed(2)}%`;
      }

      const nextFinale = p >= 0.88;
      if (nextFinale !== isAtFinaleRef.current) {
        isAtFinaleRef.current = nextFinale;
        setIsAtFinale(nextFinale);
      }
    };

    const onResize = () => {
      measureScrollBounds();
      updateScrollState();
    };

    measureScrollBounds();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    updateScrollState();

    return () => {
      window.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', onResize);
    };
  }, [
    applyBackgroundTheme,
    fallbackCardsRef,
    fallbackStageRef,
    finaleSectionRef,
    progressBarRef,
    sceneRef,
  ]);

  return {
    isAtFinale,
    applyBackgroundTheme,
    resetBackgroundTheme,
    scrollToHash,
    handleBottomCueClick,
  };
}
