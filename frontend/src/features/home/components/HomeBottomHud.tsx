import type { RefObject } from 'react';

export interface HomeBottomHudProps {
  readonly isAtFinale: boolean;
  readonly progressBarRef: RefObject<HTMLDivElement | null>;
  readonly onScrollCueClick: () => void;
}

export function HomeBottomHud({
  isAtFinale,
  progressBarRef,
  onScrollCueClick,
}: HomeBottomHudProps) {
  return (
    <div className="hud-bottom" id="hud-bottom" aria-label="Tiến trình cuộn">
      <div className="hud-bottom-inner">
        <button
          type="button"
          className="hud-scroll-cue"
          id="hud-scroll-cue"
          onClick={onScrollCueClick}
        >
          <span id="hud-scroll-text">
            {isAtFinale ? 'VỀ ĐẦU TRANG' : 'CUỘN ĐỂ KHÁM PHÁ'}
          </span>
          <span id="hud-scroll-arrow" aria-hidden="true">
            {isAtFinale ? '\u2191' : '\u2193'}
          </span>
        </button>
      </div>
      <div className="scroll-progress-track" aria-hidden="true">
        <div ref={progressBarRef} className="scroll-progress-bar" id="scroll-progress-bar" />
      </div>
    </div>
  );
}
