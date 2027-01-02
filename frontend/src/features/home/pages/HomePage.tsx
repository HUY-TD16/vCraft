import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { PublicHeader } from '@/components/shared/PublicHeader';
import { HomeBottomHud } from '../components/HomeBottomHud';
import { HomeEditorialSections } from '../components/HomeEditorialSections';
import { HomeFallbackStage } from '../components/HomeFallbackStage';
import { HomeFooter } from '../components/HomeFooter';
import { QuoteBriefModal } from '../components/QuoteBriefModal';
import { useHomeScrollSync } from '../hooks/useHomeScrollSync';
import { useToast } from '../hooks/useToast';
import { createFallbackNavyMarbleDataUrl } from '../scene/proceduralTextures';
import { StudioThreeScene } from '../scene/studioScene';
import type { CeramicDiscipline } from '../types/home.types';
import '../styles/home-landing.css';

export default function HomePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackStageRef = useRef<HTMLDivElement>(null);
  const fallbackCardsRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const finaleSectionRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<StudioThreeScene | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const { forceNoWebGL, forceReducedMotion } = useMemo(() => {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const params = new URLSearchParams(search);
    return {
      forceNoWebGL: params.get('webgl') === '0',
      forceReducedMotion: params.get('reducedMotion') === '1',
    };
  }, []);

  const [webglUnsupported, setWebglUnsupported] = useState(forceNoWebGL);
  const [activeCardIndex, setActiveCardIndex] = useState(-1);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [briefModal, setBriefModal] = useState<{
    isOpen: boolean;
    cycle: number;
    discipline?: CeramicDiscipline;
    prefillNote?: string;
  }>({ isOpen: false, cycle: 0 });

  const navigate = useNavigate();
  const { toastMessage, showToast, dismissToast } = useToast(4200);

  const {
    isAtFinale,
    applyBackgroundTheme,
    resetBackgroundTheme,
    scrollToHash,
    handleBottomCueClick,
  } = useHomeScrollSync({
    sceneRef,
    fallbackStageRef,
    fallbackCardsRef,
    progressBarRef,
    finaleSectionRef,
  });

  const showComingSoonToast = useCallback(
    (pageTitle: string) => {
      showToast(`Trang "${pageTitle}" chưa được xây dựng — hiện tại bạn đang xem Trang chủ vCraft.`);
    },
    [showToast]
  );

  const openBriefModal = useCallback(
    (preselectedDiscipline?: CeramicDiscipline, prefillNote?: string) => {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
      setBriefModal((prev) => ({ isOpen: true, cycle: prev.cycle + 1, discipline: preselectedDiscipline, prefillNote }));
    },
    []
  );

  const closeBriefModal = useCallback(() => {
    setBriefModal((prev) => ({ ...prev, isOpen: false }));
    lastFocusedRef.current?.focus?.();
  }, []);

  const handleSelectProject = useCallback(() => {
    navigate('/catalog');
  }, [navigate]);

  const handleSelectCapability = useCallback(
    (index: number, discipline?: CeramicDiscipline) => {
      if (index === 0) {
        navigate('/workshops');
        return;
      }
      if (index === 1) {
        navigate('/catalog');
        return;
      }
      if (index === 2) {
        navigate('/buyer/requests/new');
        return;
      }
      if (index === 4) {
        navigate('/map');
        return;
      }
      openBriefModal(discipline);
    },
    [navigate, openBriefModal],
  );

  const handleCardHighlight = useCallback((index: number) => {
    setActiveCardIndex(index);
    sceneRef.current?.setExternalCardHighlight(index);
  }, []);

  const handleExternalCardHighlight = useCallback((index: number) => {
    sceneRef.current?.setExternalCardHighlight(index);
  }, []);

  // Khởi tạo thuộc tính DOM & Three.js Scene (dọn dẹp sạch khi unmount hoặc React StrictMode)
  useEffect(() => {
    const htmlEl = document.documentElement;
    htmlEl.setAttribute('data-vcraft-home', 'true');
    htmlEl.setAttribute('data-theme', 'dark');
    htmlEl.setAttribute('data-hero-navy', 'true');
    document.body.classList.add('vcraft-home-body');

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const scene = new StudioThreeScene({
      canvas,
      forceNoWebGL,
      onCardHoverChange: (index) => setActiveCardIndex(index),
      onBackgroundSample: (cssColor, luminance, marbleMix) => applyBackgroundTheme(cssColor, luminance, marbleMix),
    });

    sceneRef.current = scene;
    if (forceReducedMotion) scene.setReducedMotion(true);

    if (!scene.supported) {
      setWebglUnsupported(true);
      document.body.classList.add('webgl-fallback');
      const dataUrl = createFallbackNavyMarbleDataUrl(256, 256);
      if (dataUrl && fallbackStageRef.current) {
        fallbackStageRef.current.style.setProperty('--navy-marble-bg', `url(${dataUrl})`);
      }
    } else {
      setWebglUnsupported(false);
      document.body.classList.remove('webgl-fallback');
    }

    window.StudioApp = { scene, replaceAsset: (slotName, glbUrl) => scene.replaceAsset(slotName, glbUrl) };

    const mediaReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onReducedChange = (e: MediaQueryListEvent) => scene.setReducedMotion(e.matches || forceReducedMotion);
    mediaReduced.addEventListener('change', onReducedChange);

    return () => {
      mediaReduced.removeEventListener('change', onReducedChange);
      scene.dispose();
      sceneRef.current = null;
      delete window.StudioApp;
      document.body.classList.remove('vcraft-home-body', 'webgl-fallback');
      document.body.style.backgroundColor = '';
      resetBackgroundTheme();
      htmlEl.removeAttribute('data-vcraft-home');
      htmlEl.removeAttribute('data-theme');
      htmlEl.removeAttribute('data-hero-navy');
    };
  }, [applyBackgroundTheme, forceNoWebGL, forceReducedMotion, resetBackgroundTheme]);

  // Đóng modal / drawer / toast bằng phím Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (briefModal.isOpen) closeBriefModal();
      if (isDrawerOpen) setIsDrawerOpen(false);
      if (toastMessage) dismissToast();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [briefModal.isOpen, closeBriefModal, dismissToast, isDrawerOpen, toastMessage]);

  return (
    <div className="vcraft-home">
      <a className="skip-link" href="#main-content">
        Chuyển tới nội dung chính
      </a>

      <HomeFallbackStage
        canvasRef={canvasRef}
        fallbackStageRef={fallbackStageRef}
        fallbackCardsRef={fallbackCardsRef}
        webglUnsupported={webglUnsupported}
      />

      <PublicHeader
        isDrawerOpen={isDrawerOpen}
        onDrawerOpenChange={setIsDrawerOpen}
        toastMessage={toastMessage}
        onShowToast={showComingSoonToast}
        onDismissToast={dismissToast}
        onNavigateHome={scrollToHash}
      />

      <HomeEditorialSections
        finaleSectionRef={finaleSectionRef}
        activeCardIndex={activeCardIndex}
        onCardHighlight={handleCardHighlight}
        onExternalCardHighlight={handleExternalCardHighlight}
        onSelectProject={handleSelectProject}
        onSelectCapability={handleSelectCapability}
        onOpenBriefModal={openBriefModal}
      />

      <HomeFooter
        onNavigateHash={scrollToHash}
        onOpenBriefModal={() => openBriefModal()}
        onShowToast={showComingSoonToast}
      />

      <HomeBottomHud
        isAtFinale={isAtFinale}
        progressBarRef={progressBarRef}
        onScrollCueClick={handleBottomCueClick}
      />

      <QuoteBriefModal
        isOpen={briefModal.isOpen}
        openCycle={briefModal.cycle}
        discipline={briefModal.discipline}
        prefillNote={briefModal.prefillNote}
        onClose={closeBriefModal}
      />
    </div>
  );
}
