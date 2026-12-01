import type { CeramicDiscipline } from '../types/home.types';
import { QuickQuoteForm } from './QuickQuoteForm';

export interface QuoteBriefModalProps {
  readonly isOpen: boolean;
  readonly openCycle: number;
  readonly discipline?: CeramicDiscipline;
  readonly prefillNote?: string;
  readonly onClose: () => void;
}

export function QuoteBriefModal({
  isOpen,
  openCycle,
  discipline,
  prefillNote,
  onClose,
}: QuoteBriefModalProps) {
  return (
    <div
      className="modal-backdrop"
      id="brief-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brief-modal-title"
      hidden={!isOpen}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-card--brief">
        <button
          type="button"
          className="modal-close-btn"
          id="brief-close-btn"
          aria-label="Đóng biểu mẫu yêu cầu báo giá"
          onClick={onClose}
        >
          &times;
        </button>

        <p className="modal-eyebrow">YÊU CẦU BÁO GIÁ SỈ / QUOTE REQUEST</p>
        <h3 className="modal-title" id="brief-modal-title">
          Gửi đơn tới xưởng Bát Tràng
        </h3>
        <p className="modal-subtitle">Nhập quy cách men, số lượng và thời hạn bàn giao.</p>

        <QuickQuoteForm
          variant="modal"
          openCycle={openCycle}
          preselectedDiscipline={discipline}
          prefillNote={prefillNote}
        />
      </div>
    </div>
  );
}
