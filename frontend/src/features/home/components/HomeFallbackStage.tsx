import type { RefObject } from 'react';
import { PROJECTS } from '../data/content';

export interface HomeFallbackStageProps {
  readonly canvasRef: RefObject<HTMLCanvasElement | null>;
  readonly fallbackStageRef: RefObject<HTMLDivElement | null>;
  readonly fallbackCardsRef: RefObject<HTMLDivElement | null>;
  readonly webglUnsupported: boolean;
  readonly onSelectProject?: (index: number) => void;
}

export function HomeFallbackStage({
  canvasRef,
  fallbackStageRef,
  fallbackCardsRef,
  webglUnsupported,
  onSelectProject,
}: HomeFallbackStageProps) {
  return (
    <div id="stage-root" className="stage-root" aria-hidden="true">
      <canvas
        ref={canvasRef}
        id="studio-canvas"
        className="studio-canvas"
        hidden={webglUnsupported}
      />

      {/* CSS 3D Depth Fallback (activated automatically when WebGL is unavailable) */}
      <div
        ref={fallbackStageRef}
        id="fallback-stage"
        className="fallback-stage"
        hidden={!webglUnsupported}
      >
        <div className="fallback-ribbon" />
        <div className="fallback-orb" />
        <div ref={fallbackCardsRef} className="fallback-cards">
          {PROJECTS.map((project, idx) => (
            <div
              key={project.id}
              className={`fallback-card fallback-card--0${idx + 1}`}
              data-fallback-card={idx}
              role="button"
              tabIndex={0}
              aria-label={project.title}
              onClick={() => onSelectProject?.(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectProject?.(idx);
                }
              }}
            >
              <img
                className="fc-img"
                src={project.cardImage}
                alt={project.fallbackAlt}
                loading="lazy"
              />
            </div>
          ))}
        </div>
        <div className="fallback-cursor" />
      </div>
    </div>
  );
}
