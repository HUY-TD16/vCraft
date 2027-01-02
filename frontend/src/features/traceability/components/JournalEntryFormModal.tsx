import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToastContext } from '@/app/providers/ToastProvider';
import { FileUpload } from '@/components/shared/FileUpload';
import type { MediaImageItem } from '@/components/shared/media-upload';
import { Button } from '@/components/ui/Button';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ApiError } from '@/lib/api-client';
import { traceabilityQueryKeys } from '../api/queryKeys';
import { createJournalEntry, updateJournalEntry } from '../api/traceability.api';
import {
  SUGGESTED_JOURNAL_STAGES,
  journalEntryFormResolver,
  toIsoUtcFromLocalDateTime,
  toLocalDateTimeInputValue,
  type JournalEntryFormValues,
} from '../schemas/traceability.schema';
import type { BatchStatus, JournalEntryDto } from '../types/traceability.types';

export interface JournalEntryFormModalProps {
  readonly isOpen: boolean;
  readonly batchId: string;
  readonly batchStatus: BatchStatus;
  readonly editing: JournalEntryDto | null;
  readonly onClose: () => void;
}

export function JournalEntryFormModal({
  isOpen,
  batchId,
  batchStatus,
  editing,
  onClose,
}: JournalEntryFormModalProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();

  const [images, setImages] = useState<readonly MediaImageItem[]>([]);
  const [imagesError, setImagesError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<JournalEntryFormValues>({
    resolver: journalEntryFormResolver,
    defaultValues: {
      stage: '',
      performed_at: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setImagesError(null);
    setIsUploading(false);

    if (editing) {
      reset({
        stage: editing.stage,
        performed_at: toLocalDateTimeInputValue(editing.performed_at),
        notes: editing.notes ?? '',
      });
      setImages(editing.images);
    } else {
      reset({
        stage: '',
        performed_at: toLocalDateTimeInputValue(new Date()),
        notes: '',
      });
      setImages([]);
    }
  }, [editing, isOpen, reset]);

  const saveMutation = useMutation({
    mutationFn: (values: JournalEntryFormValues) => {
      const performedAtIso = toIsoUtcFromLocalDateTime(values.performed_at);
      if (!performedAtIso) {
        throw new Error('Thời điểm thực hiện không hợp lệ.');
      }

      const payload = {
        stage: values.stage.trim(),
        performed_at: performedAtIso,
        notes: values.notes.trim() || null,
        image_ids: images.map((item) => item.id),
      };

      return editing
        ? updateJournalEntry(batchId, editing.id, payload)
        : createJournalEntry(batchId, payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: traceabilityQueryKeys.all });
      showToast(
        editing ? 'Đã cập nhật mốc công đoạn.' : 'Đã thêm mốc công đoạn mới.',
        'success',
      );
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const fields: readonly (keyof JournalEntryFormValues)[] = [
          'stage',
          'performed_at',
          'notes',
        ];
        let matched = false;
        for (const field of fields) {
          const msg = findFieldError(err.errors, field);
          if (msg) {
            setError(field, { message: msg });
            matched = true;
          }
        }
        const imgMsg = findFieldError(err.errors, 'image_ids');
        if (imgMsg) {
          setImagesError(imgMsg);
          matched = true;
        }
        if (!matched) {
          showToast(err.message, 'error');
        }
        return;
      }
      showToast('Không thể lưu mốc nhật ký. Vui lòng thử lại.', 'error');
    },
  });

  const onSubmit = (values: JournalEntryFormValues) => {
    setImagesError(null);
    if (isUploading) {
      setImagesError('Vui lòng chờ tải ảnh hoàn tất trước khi lưu.');
      return;
    }
    if (images.length < 1 || images.length > 10) {
      setImagesError('Mỗi mốc công đoạn cần từ 1 đến 10 ảnh minh chứng hiện trường.');
      return;
    }
    saveMutation.mutate(values);
  };

  return (
    <Modal
      isOpen={isOpen}
      title={editing ? 'Chỉnh sửa mốc công đoạn' : 'Thêm mốc nhật ký công đoạn'}
      onClose={() => {
        if (!saveMutation.isPending && !isUploading) onClose();
      }}
      className="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {editing && batchStatus === 'published' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Lô gốm đã công bố: khi bạn lưu thay đổi, nội dung và ảnh trước khi sửa sẽ được hệ
            thống lưu tự động vào lịch sử chỉnh sửa (UC-13).
          </div>
        )}

        <FormField
          label="Tên công đoạn sản xuất"
          htmlFor="journal-stage"
          required
          hint="Chọn nhanh gợi ý bên dưới hoặc nhập đúng công đoạn thực tế tại xưởng."
          error={errors.stage?.message}
        >
          <Input
            id="journal-stage"
            maxLength={200}
            placeholder="VD: Chuẩn bị đất, Vuốt tạo hình, Nung lò 1.280°C..."
            hasError={Boolean(errors.stage)}
            {...register('stage')}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUGGESTED_JOURNAL_STAGES.map((stageName) => (
              <button
                key={stageName}
                type="button"
                onClick={() => setValue('stage', stageName, { shouldValidate: true })}
                className="min-h-[36px] rounded-full border border-brand-200 bg-brand-50 px-3 text-xs font-medium text-charcoal transition-colors hover:border-terracotta/50 hover:text-terracotta"
              >
                {stageName}
              </button>
            ))}
          </div>
        </FormField>

        <FormField
          label="Thời điểm thực hiện (giờ Việt Nam)"
          htmlFor="journal-performed-at"
          required
          error={errors.performed_at?.message}
        >
          <Input
            id="journal-performed-at"
            type="datetime-local"
            hasError={Boolean(errors.performed_at)}
            {...register('performed_at')}
          />
        </FormField>

        <FormField
          label="Ghi chú kỹ thuật mộc"
          htmlFor="journal-notes"
          hint="Mô tả đất, men, nhiệt độ lò, thời gian phơi sấy... (tùy chọn, tối đa 10.000 ký tự)"
          error={errors.notes?.message}
        >
          <Textarea
            id="journal-notes"
            rows={4}
            maxLength={10_000}
            placeholder="VD: Phơi râm tự nhiên 4 ngày, tiện gọt chân đế rồi nhúng men lam tro..."
            hasError={Boolean(errors.notes)}
            {...register('notes')}
          />
        </FormField>

        <FileUpload
          label="Ảnh minh chứng hiện trường"
          contextType="journal_entry"
          contextId={editing?.id ?? null}
          targetWorkshopId={user?.workshop_id ?? undefined}
          value={images}
          onChange={(next) => {
            setImages(next);
            if (next.length >= 1) setImagesError(null);
          }}
          maxFiles={10}
          required
          hint="Bắt buộc ít nhất 1 ảnh, tối đa 10 ảnh cho mỗi mốc công đoạn."
          error={imagesError ?? undefined}
          onUploadingChange={setIsUploading}
        />

        <div className="mt-2 flex flex-col-reverse gap-2 border-t border-brand-100 pt-4 sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            disabled={saveMutation.isPending || isUploading}
            onClick={onClose}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={isUploading}
            isLoading={saveMutation.isPending}
            loadingLabel={editing ? 'Đang lưu thay đổi...' : 'Đang thêm mốc...'}
          >
            {isUploading
              ? 'Đang tải ảnh lên...'
              : editing
                ? 'Lưu thay đổi'
                : 'Lưu mốc công đoạn'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
