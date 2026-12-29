import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Clock } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeVN } from '@/lib/formatters';
import { getPublicNewsDetail } from '../../api/news.api';
import { communityQueryKeys } from '../../api/queryKeys';
import { NewsPostTypeBadge } from '../../components/NewsBadges';

export default function CommunityDetailPage() {
  const { id = '' } = useParams();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: communityQueryKeys.publicDetail(id),
    queryFn: () => getPublicNewsDetail(id),
    enabled: Boolean(id),
  });

  const isNotFound =
    !id || (error instanceof ApiError && (error.status === 404 || error.code === 'RESOURCE_NOT_FOUND'));

  if (isPending && id) {
    return <LoadingSpinner label="Đang tải nội dung bài viết..." />;
  }

  if (isNotFound) {
    return (
      <div className="py-6">
        <EmptyState
          title="Không tìm thấy bài viết"
          description="Bài viết có thể đã bị ẩn hoặc đường dẫn không còn tồn tại."
          action={
            <Link to="/community">
              <Button variant="secondary">Quay lại bảng tin</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const post = data.data;

  return (
    <article className="mx-auto max-w-4xl">
      <PageHeader
        title={post.title}
        breadcrumbs={[
          { label: 'Trang chủ', to: '/' },
          { label: 'Bảng tin cộng đồng', to: '/community' },
          { label: 'Chi tiết bài viết' },
        ]}
        actions={
          <Link to="/community">
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Quay lại bảng tin
            </Button>
          </Link>
        }
      />

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3 border-b border-terracotta/15 pb-4 text-xs text-muted">
          <NewsPostTypeBadge postType={post.post_type} />
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Công bố: {formatDateTimeVN(post.published_at ?? post.created_at)}
          </span>
          {post.updated_at !== post.created_at && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Cập nhật: {formatDateTimeVN(post.updated_at)}
            </span>
          )}
        </div>

        <div className="mt-6 whitespace-pre-line text-base leading-relaxed text-charcoal">
          {post.content}
        </div>
      </Card>
    </article>
  );
}
