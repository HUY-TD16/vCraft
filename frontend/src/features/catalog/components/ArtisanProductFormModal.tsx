import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToastContext } from '@/app/providers/ToastProvider';
import { FileUpload } from '@/components/shared/FileUpload';
import type { MediaImageItem } from '@/components/shared/media-upload';
import { Button } from '@/components/ui/Button';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ApiError } from '@/lib/api-client';
import { formatVnd } from '@/lib/formatters';
import { createArtisanProduct, updateArtisanProduct } from '../api/products.api';
import { catalogQueryKeys } from '../api/queryKeys';
import { productFormResolver, type ProductFormValues } from '../schemas/product.schema';
import type {
  ArtisanBatchOption,
  OwnProduct,
  PublicCategory,
} from '../types/product.types';

export interface ArtisanProductFormModalProps {
  readonly isOpen: boolean;
  readonly editing: OwnProduct | null;
  readonly categories: readonly PublicCategory[];
  readonly batches: readonly ArtisanBatchOption[];
  readonly onClose: () => void;
}

const DEFAULT_VALUES: ProductFormValues = {
  name: '',
  category_id: '',
  batch_id: '',
  price: '',
  description: '',
};

export function ArtisanProductFormModal({
  isOpen,
  editing,
  categories,
  batches,
  onClose,
}: ArtisanProductFormModalProps) {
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
    watch,
    setError,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: productFormResolver,
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!isOpen) return;
    setImagesError(null);
    setIsUploading(false);

    if (editing) {
      reset({
        name: editing.name,
        category_id: editing.category.id,
        batch_id: editing.batch.id,
        price: String(editing.price),
        description: editing.description ?? '',
      });
      setImages(editing.images);
    } else {
      reset(DEFAULT_VALUES);
      setImages([]);
    }
  }, [editing, isOpen, reset]);

  const currentBatch = editing
    ? batches.find((batch) => batch.id === editing.batch.id)
    : undefined;
  const isBatchLocked = Boolean(
    editing && (editing.batch.trace_url !== null || currentBatch?.status === 'published'),
  );
  const requiresImageOnSave = Boolean(editing && editing.status !== 'draft');
  const targetWorkshopId = user?.workshop_id ?? editing?.workshop.id ?? undefined;

  const hasCurrentCategoryInActiveList = Boolean(
    editing && categories.some((category) => category.id === editing.category.id),
  );
  const hasCurrentBatchInList = Boolean(
    editing && batches.some((batch) => batch.id === editing.batch.id),
  );

  const watchedPrice = watch('price');
  const parsedPricePreview =
    /^[1-9][0-9]{0,14}$/.test(watchedPrice.trim()) ? formatVnd(watchedPrice.trim()) : null;

  const saveMutation = useMutation({
    mutationFn: (values: ProductFormValues) => {
      const payload = {
        name: values.name.trim(),
        category_id: values.category_id,
        batch_id: isBatchLocked && editing ? editing.batch.id : values.batch_id,
        price: Number(values.price.trim()),
        description: values.description.trim() || null,
        image_ids: images.map((item) => item.id),
      };

      return editing
        ? updateArtisanProduct(editing.id, payload)
        : createArtisanProduct(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogQueryKeys.all });
      showToast(
        editing ? 'Đã cập nhật sản phẩm.' : 'Đã tạo sản phẩm nháp mới.',
        'success',
      );
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const fieldMap: readonly (keyof ProductFormValues)[] = [
          'name',
          'category_id',
          'batch_id',
          'price',
          'description',
        ];
        let matchedField = false;
        for (const field of fieldMap) {
          const msg = findFieldError(err.errors, field);
          if (msg) {
            setError(field, { message: msg });
            matchedField = true;
          }
        }
        const imgErr = findFieldError(err.errors, 'image_ids');
        if (imgErr) {
          setImagesError(imgErr);
          matchedField = true;
        }
        if (!matchedField) {
          showToast(err.message, 'error');
        }
        return;
      }
      showToast('Không thể lưu sản phẩm. Vui lòng thử lại.', 'error');
    },
  });

  const onSubmit = (values: ProductFormValues) => {
    setImagesError(null);
    if (isUploading) {
      setImagesError('Vui lòng chờ tải ảnh hoàn tất trước khi lưu.');
      return;
    }
    if (requiresImageOnSave && images.length === 0) {
      setImagesError('Sản phẩm đã công bố hoặc đang ẩn phải giữ tối thiểu 1 ảnh.');
      return;
    }
    saveMutation.mutate(values);
  };

  return (
    <Modal
      isOpen={isOpen}
      title={editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
      onClose={() => {
        if (!saveMutation.isPending && !isUploading) onClose();
      }}
      className="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <FormField
          label="Tên sản phẩm"
          htmlFor="product-name"
          required
          error={errors.name?.message}
        >
          <Input
            id="product-name"
            placeholder="VD: Bộ ấm chén men lam vẽ tay hoa sen"
            maxLength={300}
            hasError={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Phân loại gốm"
            htmlFor="product-category"
            required
            error={errors.category_id?.message}
          >
            <Select
              id="product-category"
              hasError={Boolean(errors.category_id)}
              {...register('category_id')}
            >
              <option value="">-- Chọn phân loại --</option>
              {editing && !hasCurrentCategoryInActiveList && (
                <option value={editing.category.id}>
                  {editing.category.name} (Đã tạm ngừng)
                </option>
              )}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Giá tham khảo (VND)"
            htmlFor="product-price"
            required
            hint={parsedPricePreview ? `Hiển thị: ${parsedPricePreview}` : 'Số nguyên dương tính theo VND'}
            error={errors.price?.message}
          >
            <Input
              id="product-price"
              inputMode="numeric"
              placeholder="VD: 450000"
              hasError={Boolean(errors.price)}
              {...register('price')}
            />
          </FormField>
        </div>

        <FormField
          label="Lô sản xuất gắn kèm"
          htmlFor="product-batch"
          required
          hint={
            isBatchLocked
              ? 'Lô hiện tại đã công bố nên không thể chuyển sản phẩm sang lô khác (BR-07).'
              : 'Sản phẩm chỉ công bố được khi lô gắn kèm đã được công bố.'
          }
          error={errors.batch_id?.message}
        >
          <Select
            id="product-batch"
            disabled={isBatchLocked}
            hasError={Boolean(errors.batch_id)}
            {...register('batch_id')}
          >
            <option value="">-- Chọn lô sản xuất --</option>
            {editing && !hasCurrentBatchInList && (
              <option value={editing.batch.id}>
                {editing.batch.name} ({editing.batch.trace_url ? 'Đã công bố' : 'Nháp'})
              </option>
            )}
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.name} ({batch.status === 'published' ? 'Đã công bố' : 'Nháp'})
              </option>
            ))}
          </Select>
          {batches.length === 0 && !editing && (
            <p className="mt-1 text-xs text-ochre">
              Xưởng chưa có lô sản xuất nào.{' '}
              <Link to="/artisan/batches" className="font-medium underline hover:text-terracotta">
                Tạo lô sản xuất trước tại đây
              </Link>
              .
            </p>
          )}
        </FormField>

        <FormField
          label="Mô tả & quy cách sản phẩm"
          htmlFor="product-description"
          hint="Dung tích, kích thước, chất men, kỹ thuật nung... (tối đa 10.000 ký tự)"
          error={errors.description?.message}
        >
          <Textarea
            id="product-description"
            rows={4}
            maxLength={10_000}
            placeholder="Nhập mô tả chi tiết về quy cách, chất men, kích thước..."
            hasError={Boolean(errors.description)}
            {...register('description')}
          />
        </FormField>

        <FileUpload
          label="Ảnh sản phẩm"
          contextType="product"
          contextId={editing?.id ?? null}
          targetWorkshopId={targetWorkshopId}
          value={images}
          onChange={(next) => {
            setImages(next);
            if (next.length > 0) setImagesError(null);
          }}
          maxFiles={10}
          required={requiresImageOnSave}
          hint={
            requiresImageOnSave
              ? 'Sản phẩm đã công bố hoặc đang ẩn phải giữ tối thiểu 1 ảnh.'
              : 'Có thể lưu nháp trước; khi công bố sản phẩm cần tối thiểu 1 ảnh.'
          }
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
            loadingLabel={editing ? 'Đang lưu thay đổi...' : 'Đang tạo sản phẩm...'}
          >
            {isUploading
              ? 'Đang tải ảnh lên...'
              : editing
                ? 'Lưu thay đổi'
                : 'Lưu sản phẩm nháp'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
