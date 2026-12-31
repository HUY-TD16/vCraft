import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { formatDateTimeVN } from '@/lib/formatters';
import { getPublicNewsDetail } from '../../api/news.api';
import { communityQueryKeys } from '../../api/queryKeys';
import { NEWS_POST_TYPE_META, NewsPostTypeBadge } from '../../components/NewsBadges';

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
      <div className="py-10">
        <EmptyState
          title="Không tìm thấy bài viết"
          description="Bài viết có thể đã bị ẩn hoặc đường dẫn không còn tồn tại."
          action={
            <Link to="/community">
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Quay lại bảng tin
              </Button>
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
  const meta = NEWS_POST_TYPE_META[post.post_type];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Link to="/" className="transition-colors hover:text-terracotta">
            Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted/60" aria-hidden="true" />
          <Link to="/community" className="transition-colors hover:text-terracotta">
            Bảng tin cộng đồng
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted/60" aria-hidden="true" />
          <span className="font-medium text-charcoal">Bài viết #{post.id}</span>
        </nav>

        <Link to="/community">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Quay lại bảng tin
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <article className="overflow-hidden rounded-3xl border border-terracotta/15 bg-surface shadow-xs lg:col-span-8">
          <div className={cn('h-1.5 w-full', meta.accentBarClass)} />

          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-3">
              <NewsPostTypeBadge postType={post.post_type} />
              <span className="font-mono text-xs text-muted">Mã #{post.id}</span>
            </div>

            <h1 className="mt-4 font-serif text-2xl font-semibold leading-tight text-charcoal sm:text-4xl">
              {post.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-terracotta/15 py-3.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                Ban quản lý làng gốm Bát Tràng
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                Công bố: {formatDateTimeVN(post.published_at ?? post.created_at)}
              </span>
              {post.updated_at !== post.created_at && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                  Cập nhật: {formatDateTimeVN(post.updated_at)}
                </span>
              )}
            </div>

            <div className="mt-8 max-w-[65ch] whitespace-pre-line text-base leading-[1.85] text-charcoal/90 sm:text-[17px]">
              {post.content}
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-terracotta/15 pt-6">
              <p className="text-xs text-muted">
                Thông báo chính thức từ Ban quản lý làng nghề gốm sứ Bát Tràng.
              </p>
              <Link to="/community">
                <Button variant="secondary">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Về danh sách bảng tin
                </Button>
              </Link>
            </div>
          </div>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
          <div className="rounded-2xl border border-terracotta/15 bg-surface p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-serif text-base font-semibold text-charcoal">
              <FileText className="h-4 w-4 text-terracotta" aria-hidden="true" />
              Thông tin bản tin
            </h2>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-terracotta/10 pb-2.5">
                <dt className="text-muted">Chuyên mục</dt>
                <dd>
                  <NewsPostTypeBadge postType={post.post_type} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-terracotta/10 pb-2.5">
                <dt className="text-muted">Mã bài viết</dt>
                <dd className="font-mono text-xs font-medium text-charcoal">#{post.id}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-terracotta/10 pb-2.5">
                <dt className="text-muted">Ngày công bố</dt>
                <dd className="text-xs font-medium text-charcoal">
                  {formatDateTimeVN(post.published_at ?? post.created_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Múi giờ</dt>
                <dd className="text-xs text-muted">Asia/Ho_Chi_Minh (UTC+7)</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-gold-warm/25 bg-navy-marble p-5 text-porcelain shadow-xs">
            <h2 className="font-serif text-base font-semibold text-gold-warm">
              Khám phá làng gốm Bát Tràng
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-porcelain/75">
              Tìm xưởng gốm đang mở cửa đón khách hoặc tra cứu vị trí hộ nghệ nhân trên bản đồ số.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                to="/workshops"
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-porcelain/15 bg-porcelain/10 px-4 text-sm font-medium text-porcelain transition-colors hover:bg-porcelain/20"
              >
                <span className="inline-flex items-center gap-2">
                  <Compass className="h-4 w-4 text-gold-warm" aria-hidden="true" />
                  Khám phá xưởng gốm
                </span>
                <ChevronRight className="h-4 w-4 text-porcelain/60" aria-hidden="true" />
              </Link>
              <Link
                to="/map"
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-porcelain/15 bg-porcelain/10 px-4 text-sm font-medium text-porcelain transition-colors hover:bg-porcelain/20"
              >
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-gold-warm" aria-hidden="true" />
                  Bản đồ số làng nghề
                </span>
                <ChevronRight className="h-4 w-4 text-porcelain/60" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
