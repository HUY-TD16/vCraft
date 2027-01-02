import { Modal } from '@/components/ui/Modal';
import { ProtectedImage } from '@/components/ui/ProtectedImage';

export interface LightboxImage {
  readonly url: string;
  readonly alt: string;
  readonly caption?: string;
}

export interface ImageLightboxModalProps {
  readonly image: LightboxImage | null;
  readonly onClose: () => void;
}

export function ImageLightboxModal({ image, onClose }: ImageLightboxModalProps) {
  return (
    <Modal
      isOpen={Boolean(image)}
      title={image?.caption ?? 'Ảnh minh chứng công đoạn'}
      onClose={onClose}
      className="max-h-[92vh] max-w-4xl overflow-y-auto"
    >
      {image && (
        <div className="flex flex-col items-center gap-3">
          <ProtectedImage
            src={image.url}
            alt={image.alt}
            className="max-h-[70vh] w-full rounded-xl bg-brand-50 object-contain"
          />
        </div>
      )}
    </Modal>
  );
}
