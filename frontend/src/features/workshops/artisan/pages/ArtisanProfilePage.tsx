import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { Award, ImagePlus, MapPin, Star, Trash2, Upload } from 'lucide-react';
import { useToastContext } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField, findFieldError } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import {
  getOwnWorkshop,
  updateOwnWorkshop,
  uploadWorkshopMediaImage,
} from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';
import {
  artisanProfileResolver,
  type ArtisanProfileFormValues,
} from '../../schemas/workshop.schema';
import type { OwnWorkshop } from '../../types/workshop.types';

const BAT_TRANG_CENTER: [number, number] = [20.9765, 105.9154];

interface EditableImage {
  readonly id: string;
  readonly previewUrl: string;
}

interface EditableCertificate {
  readonly id?: string;
  readonly name: string;
  readonly image_id: string;
  readonly previewUrl: string;
}

function createSelectedPin(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [34, 43],
    iconAnchor: [17, 43],
    html: '<svg width="34" height="43" viewBox="0 0 36 46" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(11,34,60,0.35));"><path d="M18 2C9.16 2 2 9.16 2 18C2 29.2 18 43 18 43C18 43 34 29.2 34 18C34 9.16 26.84 2 18 2Z" fill="#8c4623" stroke="#f3c16c" stroke-width="2.8"/><circle cx="18" cy="17.5" r="6" fill="#fbf8f4"/></svg>',
  });
}

function MapClickHandler({
  onSelect,
}: {
  readonly onSelect: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(event) {
      onSelect(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6)),
      );
    },
  });
  return null;
}

export default function ArtisanProfilePage() {
  const queryClient = useQueryClient();
  const { showToast } = useToastContext();
  const [isClient, setIsClient] = useState(false);
  const [images, setImages] = useState<EditableImage[]>([]);
  const [avatarImageId, setAvatarImageId] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<EditableCertificate[]>([]);
  const [newCertName, setNewCertName] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: workshopsQueryKeys.own(),
    queryFn: getOwnWorkshop,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    watch,
    formState: { errors },
  } = useForm<ArtisanProfileFormValues>({
    resolver: artisanProfileResolver,
    defaultValues: {
      name: '',
      address: '',
      story: '',
      latitude: '',
      longitude: '',
    },
  });

  const syncAssetsFromWorkshop = (workshop: OwnWorkshop) => {
    const nextImages = workshop.images.map((img) => ({
      id: img.id,
      previewUrl: img.thumbnail_url,
    }));
    setImages(nextImages);
    const matchedAvatar = workshop.avatar_url
      ? nextImages.find((img) => workshop.avatar_url?.includes(`/images/${img.id}/`))?.id ??
        nextImages[0]?.id ??
        null
      : nextImages[0]?.id ?? null;
    setAvatarImageId(matchedAvatar);
    setCertificates(
      workshop.certificates.map((cert) => ({
        id: cert.id,
        name: cert.name,
        image_id: cert.image.id,
        previewUrl: cert.image.thumbnail_url,
      })),
    );
  };

  useEffect(() => {
    if (!data?.data || initialized) return;
    const workshop = data.data;
    reset({
      name: workshop.name,
      address: workshop.address ?? '',
      story: workshop.story ?? '',
      latitude: workshop.latitude !== null ? String(workshop.latitude) : '',
      longitude: workshop.longitude !== null ? String(workshop.longitude) : '',
    });
    syncAssetsFromWorkshop(workshop);
    setInitialized(true);
  }, [data, initialized, reset]);

  const latText = watch('latitude');
  const lngText = watch('longitude');
  const parsedLat = latText.trim() !== '' && Number.isFinite(Number(latText)) ? Number(latText) : null;
  const parsedLng = lngText.trim() !== '' && Number.isFinite(Number(lngText)) ? Number(lngText) : null;
  const hasMarker = parsedLat !== null && parsedLng !== null;

  const saveMutation = useMutation({
    mutationFn: (values: ArtisanProfileFormValues) => {
      const imageIds = images.map((img) => img.id);
      const validAvatar =
        avatarImageId && imageIds.includes(avatarImageId)
          ? avatarImageId
          : imageIds[0] ?? null;

      return updateOwnWorkshop({
        name: values.name,
        address: values.address.trim() || null,
        story: values.story.trim() || null,
        latitude: values.latitude.trim() !== '' ? Number(values.latitude) : null,
        longitude: values.longitude.trim() !== '' ? Number(values.longitude) : null,
        avatar_image_id: validAvatar,
        image_ids: imageIds,
        certificates: certificates.map((cert) => ({
          ...(cert.id ? { id: cert.id } : {}),
          name: cert.name,
          image_id: cert.image_id,
        })),
      });
    },
    onSuccess: (res) => {
      queryClient.setQueryData(workshopsQueryKeys.own(), res);
      syncAssetsFromWorkshop(res.data);
      void queryClient.invalidateQueries({ queryKey: workshopsQueryKeys.all });
      showToast('Đã lưu hồ sơ xưởng gốm.', 'success');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const fields: (keyof ArtisanProfileFormValues)[] = [
          'name',
          'address',
          'story',
          'latitude',
          'longitude',
        ];
        let mapped = false;
        for (const field of fields) {
          const msg = findFieldError(err.errors, field);
          if (msg) {
            setError(field, { message: msg });
            mapped = true;
          }
        }
        if (mapped) return;
        showToast(err.message, 'error');
        return;
      }
      showToast('Không thể lưu hồ sơ xưởng gốm.', 'error');
    },
  });

  if (isPending) {
    return <LoadingSpinner label="Đang tải hồ sơ xưởng gốm..." />;
  }

  if (isError || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const workshop = data.data;

  const handleUploadWorkshopPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (images.length >= 10) {
      showToast('Tối đa 10 ảnh hồ sơ xưởng.', 'error');
      return;
    }

    setUploadingPhoto(true);
    try {
      const res = await uploadWorkshopMediaImage({
        file,
        contextType: 'workshop_profile',
        targetWorkshopId: workshop.id,
      });
      const added: EditableImage = {
        id: res.data.image_id,
        previewUrl: res.data.thumbnail_url || res.data.display_url,
      };
      setImages((prev) => [...prev, added]);
      setAvatarImageId((prev) => prev ?? added.id);
      showToast('Đã tải ảnh xưởng lên. Nhớ bấm "Lưu hồ sơ xưởng" để áp dụng.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể tải ảnh xưởng lên.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = (id: string) => {
    setImages((prev) => {
      const next = prev.filter((img) => img.id !== id);
      if (avatarImageId === id) {
        setAvatarImageId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleUploadCertificate = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const trimmedName = newCertName.trim();
    if (!trimmedName) {
      showToast('Vui lòng nhập tên chứng nhận trước khi chọn ảnh.', 'error');
      return;
    }
    if (certificates.length >= 20) {
      showToast('Tối đa 20 ảnh chứng nhận.', 'error');
      return;
    }

    setUploadingCert(true);
    try {
      const res = await uploadWorkshopMediaImage({
        file,
        contextType: 'certificate',
        targetWorkshopId: workshop.id,
      });
      setCertificates((prev) => [
        ...prev,
        {
          name: trimmedName,
          image_id: res.data.image_id,
          previewUrl: res.data.thumbnail_url || res.data.display_url,
        },
      ]);
      setNewCertName('');
      showToast('Đã thêm chứng nhận. Nhớ bấm "Lưu hồ sơ xưởng" để áp dụng.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Không thể tải ảnh chứng nhận.', 'error');
    } finally {
      setUploadingCert(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
      className="space-y-6"
    >
      <PageHeader
        title="Quản lý hồ sơ xưởng gốm"
        description="Cập nhật câu chuyện gia đình làm nghề, địa chỉ, tọa độ bản đồ số, thư viện ảnh và chứng nhận nghệ nhân."
        breadcrumbs={[
          { label: 'Cổng Nghệ nhân', to: '/artisan/dashboard' },
          { label: 'Hồ sơ xưởng' },
        ]}
        actions={
          <Button type="submit" isLoading={saveMutation.isPending}>
            Lưu hồ sơ xưởng
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-terracotta/15 bg-surface p-6 shadow-xs lg:col-span-7">
          <h2 className="font-serif text-lg font-semibold text-charcoal">
            Thông tin cơ bản &amp; câu chuyện nghề
          </h2>

          <FormField
            label="Tên xưởng gốm"
            htmlFor="workshop-name"
            required
            error={errors.name?.message}
          >
            <Input
              id="workshop-name"
              placeholder="VD: Xưởng gốm Minh Long Bát Tràng"
              hasError={Boolean(errors.name)}
              {...register('name')}
            />
          </FormField>

          <FormField
            label="Địa chỉ xưởng"
            htmlFor="workshop-address"
            error={errors.address?.message}
          >
            <Input
              id="workshop-address"
              placeholder="VD: Xóm 2, Giang Cao, Bát Tràng, Gia Lâm, Hà Nội"
              hasError={Boolean(errors.address)}
              {...register('address')}
            />
          </FormField>

          <FormField
            label="Câu chuyện gia đình làm nghề"
            htmlFor="workshop-story"
            hint="Giới thiệu lịch sử xưởng, dòng men đặc trưng và thế mạnh chế tác (tối đa 5.000 ký tự)."
            error={errors.story?.message}
          >
            <textarea
              id="workshop-story"
              rows={7}
              placeholder="Chia sẻ câu chuyện làm gốm truyền thống của gia đình bạn..."
              className={cn(
                'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-charcoal focus:outline-2 focus:outline-offset-0',
                errors.story
                  ? 'border-red-500 focus:border-red-600 focus:outline-red-200'
                  : 'border-terracotta/25 focus:border-terracotta focus:outline-terracotta/30',
              )}
              {...register('story')}
            />
          </FormField>
        </section>

        <section className="space-y-4 rounded-2xl border border-terracotta/15 bg-surface p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-charcoal">
              <MapPin className="h-4 w-4 text-terracotta" aria-hidden="true" />
              Ghim vị trí trên bản đồ
            </h2>
            {hasMarker && (
              <Button
                variant="ghost"
                onClick={() => {
                  setValue('latitude', '');
                  setValue('longitude', '');
                }}
              >
                Xóa tọa độ
              </Button>
            )}
          </div>

          <p className="text-xs text-muted">
            Chạm trực tiếp lên bản đồ Bát Tràng bên dưới hoặc nhập tọa độ GPS để ghim vị trí xưởng.
          </p>

          <div className="h-56 overflow-hidden rounded-xl border border-terracotta/20 bg-brand-50">
            {isClient ? (
              <MapContainer
                center={hasMarker ? [parsedLat, parsedLng] : BAT_TRANG_CENTER}
                zoom={15}
                className="h-full w-full z-0"
              >
                <TileLayer
                  attribution="&copy; Google Maps"
                  url="https://mt{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}"
                  subdomains={['0', '1', '2', '3']}
                  maxZoom={20}
                />
                <MapClickHandler
                  onSelect={(lat, lng) => {
                    setValue('latitude', String(lat), { shouldValidate: true });
                    setValue('longitude', String(lng), { shouldValidate: true });
                  }}
                />
                {hasMarker && (
                  <Marker position={[parsedLat, parsedLng]} icon={createSelectedPin()} />
                )}
              </MapContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted">
                Bản đồ chọn tọa độ GPS
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              label="Vĩ độ (Latitude)"
              htmlFor="workshop-lat"
              error={errors.latitude?.message}
            >
              <Input
                id="workshop-lat"
                placeholder="20.976500"
                hasError={Boolean(errors.latitude)}
                {...register('latitude')}
              />
            </FormField>

            <FormField
              label="Kinh độ (Longitude)"
              htmlFor="workshop-lng"
              error={errors.longitude?.message}
            >
              <Input
                id="workshop-lng"
                placeholder="105.915400"
                hasError={Boolean(errors.longitude)}
                {...register('longitude')}
              />
            </FormField>
          </div>
        </section>
      </div>

      <section className="space-y-4 rounded-2xl border border-terracotta/15 bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-charcoal">
              <ImagePlus className="h-5 w-5 text-terracotta" aria-hidden="true" />
              Thư viện ảnh xưởng ({images.length}/10)
            </h2>
            <p className="mt-1 text-xs text-muted">
              Chọn 1 ảnh làm ảnh đại diện hiển thị trên danh sách xưởng và bản đồ.
            </p>
          </div>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-terracotta/30 bg-porcelain px-4 text-sm font-medium text-charcoal transition-colors hover:bg-brand-50">
            <Upload className="h-4 w-4 text-terracotta" aria-hidden="true" />
            <span>{uploadingPhoto ? 'Đang tải ảnh...' : 'Tải ảnh xưởng'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadingPhoto || images.length >= 10}
              onChange={(event) => void handleUploadWorkshopPhoto(event)}
              className="sr-only"
            />
          </label>
        </div>

        {images.length === 0 ? (
          <p className="rounded-xl border border-dashed border-terracotta/25 bg-porcelain p-6 text-center text-sm text-muted">
            Chưa có ảnh xưởng nào. Tải ít nhất 1 ảnh để đủ điều kiện công khai hồ sơ.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {images.map((img) => {
              const isAvatar = avatarImageId === img.id;
              return (
                <div
                  key={img.id}
                  className={cn(
                    'overflow-hidden rounded-xl border bg-porcelain',
                    isAvatar ? 'border-terracotta ring-2 ring-terracotta/25' : 'border-terracotta/15',
                  )}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-brand-100">
                    <ProtectedImage
                      src={img.previewUrl}
                      alt={`Ảnh xưởng #${img.id}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <button
                      type="button"
                      onClick={() => setAvatarImageId(img.id)}
                      className={cn(
                        'inline-flex min-h-[36px] items-center gap-1 rounded-full px-2.5 text-xs font-medium',
                        isAvatar
                          ? 'bg-terracotta text-porcelain'
                          : 'bg-surface text-charcoal hover:bg-brand-100',
                      )}
                    >
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                      {isAvatar ? 'Ảnh đại diện' : 'Đặt đại diện'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Xóa ảnh #${img.id}`}
                      onClick={() => handleRemovePhoto(img.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-kiln-red hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-terracotta/15 bg-surface p-6 shadow-xs">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-charcoal">
            <Award className="h-5 w-5 text-ochre" aria-hidden="true" />
            Chứng nhận &amp; giải thưởng nghề ({certificates.length}/20)
          </h2>
          <p className="mt-1 text-xs text-muted">
            Nhập tên chứng nhận hoặc danh hiệu nghệ nhân rồi chọn ảnh để đính kèm.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormField label="Tên chứng nhận mới" htmlFor="new-cert-name">
              <Input
                id="new-cert-name"
                placeholder="VD: Nghệ nhân Ưu tú Thành phố Hà Nội 2024"
                value={newCertName}
                onChange={(event) => setNewCertName(event.target.value)}
              />
            </FormField>
          </div>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-terracotta/30 bg-porcelain px-5 text-sm font-medium text-charcoal transition-colors hover:bg-brand-50">
            <Upload className="h-4 w-4 text-terracotta" aria-hidden="true" />
            <span>{uploadingCert ? 'Đang tải...' : 'Chọn ảnh & thêm'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadingCert || certificates.length >= 20}
              onChange={(event) => void handleUploadCertificate(event)}
              className="sr-only"
            />
          </label>
        </div>

        {certificates.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {certificates.map((cert, idx) => (
              <div
                key={`${cert.image_id}-${idx}`}
                className="overflow-hidden rounded-xl border border-terracotta/15 bg-porcelain"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-brand-100">
                  <ProtectedImage
                    src={cert.previewUrl}
                    alt={cert.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <span className="line-clamp-2 text-sm font-medium text-charcoal">
                    {cert.name}
                  </span>
                  <button
                    type="button"
                    aria-label={`Xóa chứng nhận ${cert.name}`}
                    onClick={() =>
                      setCertificates((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                    }
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-kiln-red hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <Button type="submit" isLoading={saveMutation.isPending}>
          Lưu hồ sơ xưởng
        </Button>
      </div>
    </form>
  );
}
