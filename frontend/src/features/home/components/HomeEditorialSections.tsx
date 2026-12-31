import type { RefObject } from 'react';
import { CAPABILITIES, PROJECTS } from '../data/content';
import type { CeramicDiscipline } from '../types/home.types';

export interface HomeEditorialSectionsProps {
  readonly finaleSectionRef: RefObject<HTMLElement | null>;
  readonly activeCardIndex: number;
  readonly onCardHighlight: (index: number) => void;
  readonly onExternalCardHighlight: (index: number) => void;
  readonly onSelectProject?: (index: number) => void;
  readonly onSelectCapability?: (index: number, discipline?: CeramicDiscipline) => void;
  readonly onOpenBriefModal: (discipline?: CeramicDiscipline) => void;
}

export function HomeEditorialSections({
  finaleSectionRef,
  activeCardIndex,
  onCardHighlight,
  onExternalCardHighlight,
  onSelectProject,
  onSelectCapability,
  onOpenBriefModal,
}: HomeEditorialSectionsProps) {
  return (
    <main id="main-content" className="scroll-main">
      {/* 01 / LÀNG NGHỀ BÁT TRÀNG (HERO) */}
      <section
        id="the-practice"
        className="scroll-section section-hero"
        data-section-index="0"
        data-section-code="01 / 05"
        data-section-label="LÀNG NGHỀ BÁT TRÀNG"
        aria-labelledby="hero-heading"
      >
        <div className="section-inner hero-grid">
          <div className="hero-copy" data-reveal="hero">
            <h1 id="hero-heading" className="hero-logo-title">
              vCraft
            </h1>

            <p className="hero-lead">
              Gốm Bát Tràng rõ nguồn gốc trọn niềm tin.
              <br />
              vCraft đưa Bát Tràng đi muôn nơi.
            </p>

          </div>
        </div>
      </section>

      {/* KINETIC TRANSITION STATEMENT */}
      <section
        id="proof-statement"
        className="scroll-section section-statement"
        data-section-index="1"
        data-section-code="01 / 05"
        data-section-label="LÀNG NGHỀ BÁT TRÀNG"
        aria-label="Thông điệp Tinh hoa Gốm Việt"
      >
        <div className="section-inner statement-grid">
          <h2 className="kinetic-monolith" data-reveal="statement">
            <span className="kinetic-line">TINH</span>
            <span className="kinetic-line">HOA</span>
            <span className="kinetic-line">
              GỐM VIỆT<span className="accent-square" aria-hidden="true" />
            </span>
          </h2>
        </div>
      </section>

      {/* 02 / TRIẾT LÝ LÀNG NGHỀ */}
      <section
        id="point-of-view"
        className="scroll-section section-pov"
        data-section-index="2"
        data-section-code="02 / 05"
        data-section-label="TRIẾT LÝ LÀNG NGHỀ"
        aria-labelledby="pov-heading"
      >
        <div className="section-inner pov-grid">
          <article className="pov-card" data-reveal="pov">
            <h2 id="pov-heading" className="mixed-heading">
              <span className="heading-condensed">Giữ lửa nghề.</span>
              <span className="heading-serif">Rõ nguồn gốc.</span>
            </h2>
            <p className="body-copy">
              Thay vì bán lẻ rời rạc, vCraft kiến tạo không gian triển lãm số cho từng hộ nghệ nhân
              Bát Tràng. Mỗi lô gốm lưu trọn nhật ký 6 công đoạn, tự động sinh mã QR truy xuất công
              khai và kết nối đơn đặt mua buôn trực tiếp tới xưởng đạt chuẩn.
            </p>
          </article>
        </div>
      </section>

      {/* 03 / TRIỂN LÃM GỐM SỐ */}
      <section
        id="selected-work"
        className="scroll-section section-work"
        data-section-index="3"
        data-section-code="03 / 05"
        data-section-label="TRIỂN LÃM GỐM SỐ"
        aria-labelledby="work-heading"
      >
        <div className="section-inner work-layout">
          <div className="work-header" data-reveal="work-header">
            <h2 id="work-heading" className="section-condensed-title">
              Triển lãm số<span className="accent-square" aria-hidden="true" />
            </h2>
          </div>

          <div className="work-stage-spacer" aria-hidden="true" />

          <div className="work-pills" role="list" aria-label="Bộ sưu tập gốm Bát Tràng">
            {PROJECTS.map((project, idx) => (
              <button
                key={project.id}
                type="button"
                className={activeCardIndex === idx ? 'work-pill is-active' : 'work-pill'}
                data-project-trigger={idx}
                role="listitem"
                onPointerEnter={() => onCardHighlight(idx)}
                onPointerLeave={() => onCardHighlight(-1)}
                onFocus={() => onCardHighlight(idx)}
                onBlur={() => onCardHighlight(-1)}
                onClick={() => onSelectProject?.(idx)}
              >
                <span className="pill-label">{project.pill}</span>
                <span className="pill-arrow" aria-hidden="true">
                  &#8599;
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 04 / HỆ SINH THÁI VCRAFT */}
      <section
        id="capabilities"
        className="scroll-section section-capabilities"
        data-section-index="4"
        data-section-code="04 / 05"
        data-section-label="HỆ SINH THÁI VCRAFT"
        aria-labelledby="capabilities-heading"
      >
        <div className="section-inner capabilities-grid">
          <div className="capabilities-panel" data-reveal="capabilities">
            <h2 id="capabilities-heading" className="mixed-heading">
              <span className="heading-condensed">Chuẩn nghiệp vụ.</span>
              <span className="heading-serif">Vững giao dịch.</span>
            </h2>

            <ul className="capabilities-list" aria-label="Nền tảng nghiệp vụ vCraft">
              {CAPABILITIES.map((cap, idx) => (
                <li key={cap.name} className="capability-item">
                  <button
                    type="button"
                    className="capability-btn"
                    data-capability-select={cap.discipline}
                    onPointerEnter={() => onExternalCardHighlight(idx % 6)}
                    onPointerLeave={() => onExternalCardHighlight(-1)}
                    onClick={() =>
                      onSelectCapability
                        ? onSelectCapability(idx, cap.discipline)
                        : onOpenBriefModal(cap.discipline)
                    }
                  >
                    <span className="capability-name">{cap.name}</span>
                    <span className="capability-detail">{cap.detail}</span>
                    <span className="capability-arrow" aria-hidden="true">
                      &#8599;
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 05 / BÁO GIÁ & KẾT NỐI (FINALE CTA) */}
      <section
        ref={finaleSectionRef}
        id="your-move"
        className="scroll-section section-finale"
        data-section-index="5"
        data-section-code="05 / 05"
        data-section-label="BÁO GIÁ & KẾT NỐI"
        aria-labelledby="finale-heading"
      >
        <div className="section-inner finale-center" data-reveal="finale">
          <h2 id="finale-heading" className="finale-heading">
            <span className="finale-condensed">Lan tỏa hồn</span>
            <span className="finale-serif">gốm Việt.</span>
          </h2>
        </div>
      </section>
    </main>
  );
}
