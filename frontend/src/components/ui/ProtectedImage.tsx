import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/cn';

export interface ProtectedImageProps {
  readonly src: string;
  readonly alt: string;
  readonly className?: string;
}

export function ProtectedImage({ src, alt, className }: ProtectedImageProps) {
  const { data: blob, isPending, isError } = useQuery({
    queryKey: ['media-blob', src],
    queryFn: () => apiClient.getBlob(src),
    staleTime: 5 * 60_000,
    enabled: Boolean(src),
  });

  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      setObjectUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  if (isError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex items-center justify-center bg-brand-100 text-xs text-muted',
          className,
        )}
      >
        Không tải được ảnh
      </div>
    );
  }

  if (isPending || !objectUrl) {
    return (
      <div
        aria-hidden="true"
        className={cn('animate-pulse bg-brand-100', className)}
      />
    );
  }

  return <img src={objectUrl} alt={alt} className={className} />;
}
