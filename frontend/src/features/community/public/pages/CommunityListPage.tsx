import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar, ChevronRight, Newspaper, Sparkles } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Pagination } from '@/components/ui/Pagination';
import { cn } from '@/lib/cn';
import { formatDateTimeVN } from '@/lib/formatters';
import { listPublicNews } from '../../api/news.api';
import { communityQueryKeys } from '../../api/queryKeys';
import {
  NEWS_POST_TYPE_LABELS,
  NEWS_POST_TYPE_META,
  NewsPostTypeBadge,
} from '../../components/NewsBadges';
import { NEWS_POST_TYPES, type NewsPostType } from '../../types/news.types';

const PAGE_LIMIT = 10;

type TypeFilter = 'all' | NewsPostType;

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
  const showFeatured = page === 1 && postType === 'all' && posts.length > 0;
  const featuredPost = showFeatured ? posts[0] : null;
  const gridPosts = showFeatured ? posts.slice(1) : posts;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-gold-warm/20 bg-navy-marble px-6 py-8 text-porcelain shadow-lg sm:px-10 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-terracotta-accent/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-gold-warm/10 blur-3xl"
        />

        <div className="relative grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <nav aria-label="Đường dẫn" className="mb-4 flex items-center gap-1.5 text-xs text-porcelain/70">
              <Link to="/" className="transition-colors hover:text-gold-warm">
                Trang chủ
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-porcelain/45" aria-hidden="true" />
              <span className="font-medium text-gold-warm">Bảng tin cộng đồng</span>
            </nav>

            <div className="inline-flex items-center gap-2 rounded-full border border-gold-warm/30 bg-porcelain/10 px-3.5 py-1 text-xs font-medium tracking-wider text-gold-warm uppercase">
              <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ban quản lý làng gốm Bát Tràng</span>
            </div>

            <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-porcelain sm:text-4xl">
              Bảng tin cộng đồng làng nghề
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-porcelain/80 sm:text-base">
              Cập nhật chính thức về nguồn nguyên liệu, lịch điện hạ tầng, chính sách hỗ trợ và các
              sự kiện làng nghề dành cho nghệ nhân cùng khách tham quan.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <div className="rounded-2xl border border-porcelain/15 bg-porcelain/5 px-5 py-3.5 backdrop-blur-xs">
              <p className="text-[11px] font-medium tracking-wider text-porcelain/65 uppercase">
                Bản tin công khai
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-gold-warm">
                {pagination ? pagination.total_records : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-porcelain/60">Giờ Việt Nam (UTC+7)</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Bộ lọc chuyên mục" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={postType === 'all'}
          onClick={() => handleTypeChange('all')}
          className={cn(
            'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta',
            postType === 'all'
              ? 'border-terracotta bg-terracotta text-porcelain shadow-xs'
              : 'border-terracotta/20 bg-surface text-charcoal/85 hover:border-terracotta/40 hover:bg-brand-50',
          )}
        >
          <span>Tất cả chuyên mục</span>
        </button>

        {NEWS_POST_TYPES.map((type) => {
          const meta = NEWS_POST_TYPE_META[type];
          const Icon = meta.icon;
          const active = postType === type;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={active}
              onClick={() => handleTypeChange(type)}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta',
                active
                  ? 'border-terracotta bg-terracotta text-porcelain shadow-xs'
                  : 'border-terracotta/20 bg-surface text-charcoal/85 hover:border-terracotta/40 hover:bg-brand-50',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{NEWS_POST_TYPE_LABELS[type]}</span>
            </button>
          );
        })}
      </section>

      {isPending && <LoadingSpinner label="Đang tải danh sách bài viết..." />}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {!isPending && !isError && posts.length === 0 && (
        <EmptyState
          title="Chưa có bài viết nào"
          description={
            postType === 'all'
              ? 'Hiện chưa có thông báo công khai từ Ban quản lý làng nghề.'
              : `Chưa có bài viết nào thuộc chuyên mục "${NEWS_POST_TYPE_LABELS[postType]}".`
          }
          action={
            postType !== 'all' ? (
              <button
                type="button"
                onClick={() => handleTypeChange('all')}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-terracotta/30 bg-surface px-5 text-sm font-medium text-charcoal transition-colors hover:bg-brand-50"
              >
                Xem tất cả chuyên mục
              </button>
            ) : undefined
          }
        />
      )}

      {!isPending && !isError && posts.length > 0 && (
        <div className="space-y-6">
          {featuredPost && (
            <Link
              to={`/community/${featuredPost.id}`}
              className="group block overflow-hidden rounded-3xl border border-terracotta/20 bg-surface shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-terracotta/45 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
            >
              <div className="grid lg:grid-cols-12">
                <div
                  className={cn(
                    'h-1.5 lg:col-span-12',
                    NEWS_POST_TYPE_META[featuredPost.post_type].accentBarClass,
                  )}
                />
                <div className="p-6 sm:p-8 lg:col-span-9">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-terracotta/10 px-2.5 py-0.5 text-xs font-semibold text-terracotta">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Mới nhất
                    </span>
                    <NewsPostTypeBadge postType={featuredPost.post_type} />
                    <span className="font-mono text-xs text-muted">#{featuredPost.id}</span>
                  </div>

                  <h2 className="mt-4 font-serif text-2xl font-semibold leading-snug text-charcoal transition-colors group-hover:text-terracotta sm:text-3xl">
                    {featuredPost.title}
                  </h2>

                  <p className="mt-3 text-sm text-muted">
                    {NEWS_POST_TYPE_META[featuredPost.post_type].description}
                  </p>
                </div>

                <div className="flex flex-row items-center justify-between gap-4 border-t border-terracotta/10 bg-brand-50/50 px-6 py-5 sm:px-8 lg:col-span-3 lg:flex-col lg:items-end lg:justify-between lg:border-t-0 lg:border-l">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    <Calendar className="h-4 w-4 shrink-0 text-terracotta/70" aria-hidden="true" />
                    <span>{formatDateTimeVN(featuredPost.published_at ?? featuredPost.created_at)}</span>
                  </div>

                  <span className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-terracotta px-5 text-sm font-medium text-porcelain transition-colors group-hover:bg-terracotta-hover">
                    <span>Đọc toàn văn</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </div>
            </Link>
          )}

          {gridPosts.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">
              {gridPosts.map((post) => {
                const meta = NEWS_POST_TYPE_META[post.post_type];
                return (
                  <Link
                    key={post.id}
                    to={`/community/${post.id}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-terracotta/15 bg-surface shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
                  >
                    <div className={cn('h-1 w-full', meta.accentBarClass)} />
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <NewsPostTypeBadge postType={post.post_type} />
                        <span className="font-mono text-xs text-muted">#{post.id}</span>
                      </div>

                      <h2 className="mt-3.5 line-clamp-2 font-serif text-lg font-semibold leading-snug text-charcoal transition-colors group-hover:text-terracotta sm:text-xl">
                        {post.title}
                      </h2>

                      <p className="mt-2 text-xs text-muted">{meta.description}</p>

                      <div className="mt-auto flex items-center justify-between gap-3 border-t border-terracotta/10 pt-4 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-muted">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDateTimeVN(post.published_at ?? post.created_at)}
                        </span>

                        <span className="inline-flex items-center gap-1 font-medium text-terracotta">
                          Đọc tiếp
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalRecords={pagination.total_records}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </div>
  );
}
