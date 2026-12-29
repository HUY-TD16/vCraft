import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { formatDateTimeVN } from '@/lib/formatters';
import { listPublicNews } from '../../api/news.api';
import { communityQueryKeys } from '../../api/queryKeys';
import { NEWS_POST_TYPE_LABELS, NewsPostTypeBadge } from '../../components/NewsBadges';
import { NEWS_POST_TYPES, type NewsPostType } from '../../types/news.types';

const PAGE_LIMIT = 10;

type TypeFilter = 'all' | NewsPostType;

const FILTER_TABS: readonly TabItem<TypeFilter>[] = [
  { value: 'all', label: 'Tất cả' },
  ...NEWS_POST_TYPES.map((type) => ({
    value: type,
    label: NEWS_POST_TYPE_LABELS[type],
  })),
];

export default function CommunityListPage() {
  const [page, setPage] = useState(1);
  const [postType, setPostType] = useState<TypeFilter>('all');

  const queryParams = {
    page,
    limit: PAGE_LIMIT,
    post_type: postType === 'all' ? undefined : postType,
  };

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: communityQueryKeys.publicList(queryParams),
    queryFn: () => listPublicNews(queryParams),
  });

  const handleTypeChange = (next: TypeFilter) => {
    setPostType(next);
    setPage(1);
  };

  const posts = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div>
      <PageHeader
        title="Bảng tin cộng đồng làng nghề"
        description="Thông báo chính thức từ Ban quản lý về nguyên liệu, lịch điện, chính sách hỗ trợ và hoạt động làng gốm Bát Tràng."
        breadcrumbs={[
          { label: 'Trang chủ', to: '/' },
          { label: 'Bảng tin cộng đồng' },
        ]}
      />

      <Tabs items={FILTER_TABS} value={postType} onChange={handleTypeChange} className="mb-6" />

      {isPending && <LoadingSpinner label="Đang tải danh sách bài viết..." />}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {!isPending && !isError && posts.length === 0 && (
        <EmptyState
          title="Chưa có bài viết nào"
          description={
            postType === 'all'
              ? 'Hiện chưa có thông báo công khai từ Ban quản lý làng nghề.'
              : 'Không có bài viết nào thuộc mục đã chọn.'
          }
        />
      )}

      {!isPending && !isError && posts.length > 0 && (
        <>
          <div className="grid gap-4">
            {posts.map((post) => (
              <Link
                key={post.id}
                to={`/community/${post.id}`}
                className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
              >
                <Card className="transition-colors group-hover:border-terracotta/40 group-hover:bg-porcelain-warm/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <NewsPostTypeBadge postType={post.post_type} />
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTimeVN(post.published_at ?? post.created_at)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-4">
                    <h2 className="font-serif text-lg font-semibold leading-snug text-charcoal transition-colors group-hover:text-terracotta sm:text-xl">
                      {post.title}
                    </h2>
                    <span className="mt-1 inline-flex shrink-0 items-center gap-1 text-sm font-medium text-terracotta">
                      Đọc tiếp
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
