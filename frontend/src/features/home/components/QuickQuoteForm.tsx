import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { DISCIPLINE_OPTIONS } from '../data/content';
import {
  createQuickQuoteResolver,
  getQuickQuoteSummaryError,
  type QuickQuoteFormValues,
  type QuickQuoteVariant,
} from '../schemas/quickQuote.schema';
import type { CeramicDiscipline } from '../types/home.types';

export interface QuickQuoteFormProps {
  readonly variant: QuickQuoteVariant;
  readonly preselectedDiscipline?: CeramicDiscipline;
  readonly prefillNote?: string;
  readonly openCycle?: number;
}

const DEFAULT_DISCIPLINE: CeramicDiscipline = 'Ấm, chén và cốc';

export function QuickQuoteForm({
  variant,
  preselectedDiscipline,
  prefillNote,
  openCycle = 0,
}: QuickQuoteFormProps) {
  const isModal = variant === 'modal';
  const resolver = useMemo(() => createQuickQuoteResolver(variant), [variant]);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean }>({
    text: '',
    isError: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    clearErrors,
  } = useForm<QuickQuoteFormValues>({
    resolver,
    defaultValues: {
      name: '',
      email: '',
      discipline: preselectedDiscipline ?? DEFAULT_DISCIPLINE,
      message: '',
    },
  });

  useEffect(() => {
    if (!isModal || openCycle <= 0) return;

    setFeedback({ text: '', isError: false });
    clearErrors();

    if (preselectedDiscipline) {
      setValue('discipline', preselectedDiscipline);
    }
    if (prefillNote && !getValues('message').trim()) {
      setValue('message', prefillNote);
    }

    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  }, [clearErrors, getValues, isModal, openCycle, prefillNote, preselectedDiscipline, setValue]);

  const onValid = (data: QuickQuoteFormValues) => {
    setFeedback({
      text: isModal
        ? `Đã ghi nhận yêu cầu báo giá nhóm "${data.discipline}". Ban quản lý Bát Tràng sẽ phản hồi tới ${data.email} trong 24 giờ.`
        : `Cảm ơn — yêu cầu nhóm "${data.discipline}" (${data.email}) đã được chuyển tới các xưởng Bát Tràng.`,
      isError: false,
    });
    reset({
      name: '',
      email: '',
      discipline: data.discipline,
      message: '',
    });
  };

  const onInvalid = () => {
    setFeedback({
      text: getQuickQuoteSummaryError(variant),
      isError: true,
    });
  };

  const onSubmit = handleSubmit(onValid, onInvalid);

  if (!isModal) {
    return (
      <form
        id="footer-inquiry-form"
        className="studio-form studio-form--compact"
        noValidate
        onSubmit={onSubmit}
      >
        <div className="form-row-inline">
          <label className="sr-only" htmlFor="footer-email">
            Email liên hệ
          </label>
          <input
            id="footer-email"
            type="email"
            required
            placeholder="buyer@doanhnghiep.vn"
            autoComplete="email"
            {...register('email')}
          />
          <label className="sr-only" htmlFor="footer-scope">
            Nhóm sản phẩm gốm
          </label>
          <select id="footer-scope" {...register('discipline')}>
            {DISCIPLINE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.value}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row-inline">
          <label className="sr-only" htmlFor="footer-note">
            Quy cách sản phẩm cần báo giá
          </label>
          <input
            id="footer-note"
            type="text"
            required
            placeholder="VD: Đặt 5.000 cốc gốm men trắng 300ml in logo..."
            {...register('message')}
          />
          <button type="submit" className="form-submit-btn">
            GỬI YÊU CẦU &#8599;
          </button>
        </div>
        <p
          id="footer-form-feedback"
          className={feedback.isError ? 'form-feedback is-error' : 'form-feedback'}
          role="status"
          aria-live="polite"
        >
          {feedback.text}
        </p>
      </form>
    );
  }

  const nameField = register('name');

  return (
    <form
      id="brief-modal-form"
      className="studio-form"
      noValidate
      onSubmit={onSubmit}
    >
      <div className="form-field">
        <label htmlFor="brief-name">HỌ TÊN / ĐƠN VỊ MUA SỈ</label>
        <input
          id="brief-name"
          type="text"
          required
          placeholder="Công ty Quà tặng Việt"
          {...nameField}
          ref={(el) => {
            nameField.ref(el);
            nameInputRef.current = el;
          }}
        />
      </div>
      <div className="form-field">
        <label htmlFor="brief-email">EMAIL LIÊN HỆ</label>
        <input
          id="brief-email"
          type="email"
          required
          placeholder="buyer@doanhnghiep.vn"
          {...register('email')}
        />
      </div>
      <div className="form-field">
        <label htmlFor="brief-discipline">PHÂN LOẠI GỐM (CATEGORY)</label>
        <select id="brief-discipline" {...register('discipline')}>
          {DISCIPLINE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.modalLabel}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="brief-message">QUY CÁCH &amp; SỐ LƯỢNG DỰ KIẾN</label>
        <textarea
          id="brief-message"
          rows={3}
          required
          placeholder="VD: 5.000 cốc gốm 300ml men trắng in logo, đóng hộp quà tặng..."
          {...register('message')}
        />
      </div>

      <div className="form-actions">
        <button type="submit" className="form-submit-btn form-submit-btn--primary">
          GỬI YÊU CẦU BÁO GIÁ &#8599;
        </button>
        <a href="mailto:bql.battrang@vcraft.vn" className="modal-direct-mail">
          hoặc gửi email bql.battrang@vcraft.vn
        </a>
      </div>
      <p
        id="brief-form-feedback"
        className={feedback.isError ? 'form-feedback is-error' : 'form-feedback'}
        role="status"
        aria-live="polite"
      >
        {feedback.text}
      </p>
    </form>
  );
}
