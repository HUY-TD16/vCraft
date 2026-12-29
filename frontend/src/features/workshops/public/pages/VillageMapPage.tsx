import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { ArrowRight, ChevronRight, Compass, MapPin, Search, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { WorkshopVisitorBadge } from '@/components/ui/StateBadge';
import { cn } from '@/lib/cn';
import { listPublicWorkshops } from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';
import type { PublicWorkshopSummary } from '../../types/workshop.types';

const BAT_TRANG_CENTER: [number, number] = [20.9765, 105.9154];
const MAP_PAGE_LIMIT = 100;

function createPinIcon(acceptingVisitors: boolean, selected: boolean): L.DivIcon {
  const fill = acceptingVisitors ? '#3a7d6b' : '#8c4623';
  const ring = selected ? '#f3c16c' : '#ffffff';
  const size = selected ? 34 : 26;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid ${ring};box-shadow:0 4px 12px rgba(11,34,60,0.35);"></span>`,
  });
}

function MapFlyController({ center }: { readonly center: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 16, { duration: 0.6 });
    }
  }, [center, map]);
  return null;
}

export default function VillageMapPage() {
  const [searchParams] = useSearchParams();
  const initialWorkshopId = searchParams.get('workshop');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialWorkshopId);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const queryParams = {
    page: 1,
    limit: MAP_PAGE_LIMIT,
    search: searchTerm || undefined,
    accepting_visitors: onlyOpen ? true : undefined,
  };

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: workshopsQueryKeys.publicList(queryParams),
    queryFn: () => listPublicWorkshops(queryParams),
  });

  const workshops = data?.data ?? [];
  const pinnedWorkshops = useMemo(
    () =>
      workshops.filter(
        (w): w is PublicWorkshopSummary & { readonly latitude: number; readonly longitude: number } =>
          w.latitude !== null && w.longitude !== null,
      ),
    [workshops],
  );

  const selectedWorkshop = useMemo(
    () => pinnedWorkshops.find((w) => w.id === selectedId) ?? null,
    [pinnedWorkshops, selectedId],
  );

  const flyTarget: [number, number] | null = selectedWorkshop
    ? [selectedWorkshop.latitude, selectedWorkshop.longitude]
    : null;

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSearchTerm(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput('');
    setSearchTerm('');
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-gold-warm/20 bg-navy-marble px-6 py-7 text-porcelain shadow-lg sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-terracotta-accent/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <nav
              aria-label="Đường dẫn"
              className="mb-3 flex items-center gap-1.5 text-xs text-porcelain/70"
            >
              <Link to="/" className="transition-colors hover:text-gold-warm">
                Trang chủ
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-porcelain/45" aria-hidden="true" />
              <span className="font-medium text-gold-warm">Bản đồ số làng nghề</span>
            </nav>

            <h1 className="font-serif text-2xl font-semibold text-porcelain sm:text-3xl">
              Bản đồ số làng gốm Bát Tràng
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-porcelain/80">
              Tra cứu vị trí xưởng gốm công khai và kiểm tra trạng thái mở cửa đón khách tham quan
              theo thời gian thực.
            </p>
          </div>

          <Link
            to="/workshops"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border border-gold-warm/35 bg-porcelain/10 px-5 text-sm font-medium text-porcelain transition-colors hover:bg-porcelain/20"
          >
            <Compass className="h-4 w-4 text-gold-warm" aria-hidden="true" />
            Xem dạng danh sách xưởng
          </Link>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <aside className="flex flex-col gap-4 rounded-2xl border border-terracotta/15 bg-surface p-4 shadow-xs lg:col-span-4 lg:h-[620px]">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                aria-label="Tìm kiếm xưởng gốm trên bản đồ"
                placeholder="Tìm tên hộ gốm..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="pr-9 pl-10"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa"
                  onClick={clearSearch}
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-brand-100 hover:text-charcoal"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-terracotta px-4 text-sm font-medium text-porcelain transition-colors hover:bg-terracotta-hover"
            >
              Tìm
            </button>
          </form>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-terracotta/15 bg-porcelain px-3.5 text-sm text-charcoal">
            <input
              type="checkbox"
              checked={onlyOpen}
              onChange={(event) => setOnlyOpen(event.target.checked)}
              className="h-4 w-4 accent-celadon"
            />
            <span>Chỉ hiện xưởng đang mở cửa đón khách</span>
          </label>

          <div className="flex items-center justify-between text-xs text-muted">
            <span>{workshops.length} xưởng phù hợp</span>
            <span>{pinnedWorkshops.length} có tọa độ GPS</span>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {isPending && <LoadingSpinner label="Đang tải danh sách xưởng..." />}
            {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
            {!isPending && !isError && workshops.length === 0 && (
              <EmptyState
                title="Không tìm thấy xưởng phù hợp"
                description="Thử bỏ bộ lọc mở cửa hoặc tìm bằng từ khóa khác."
              />
            )}

            {!isPending &&
              !isError &&
              workshops.map((workshop) => {
                const isSelected = selectedId === workshop.id;
                const hasCoords = workshop.latitude !== null && workshop.longitude !== null;
                return (
                  <div
                    key={workshop.id}
                    className={cn(
                      'rounded-xl border p-3.5 transition-colors',
                      isSelected
                        ? 'border-terracotta bg-brand-50/70'
                        : 'border-terracotta/15 bg-surface hover:border-terracotta/35',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(workshop.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-serif text-base font-semibold text-charcoal">
                          {workshop.name}
                        </h2>
                        {!hasCoords && (
                          <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-muted">
                            Chưa ghim GPS
                          </span>
                        )}
                      </div>

                      <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta/75" aria-hidden="true" />
                        <span>{workshop.address || 'Làng gốm Bát Tràng, Gia Lâm, Hà Nội'}</span>
                      </p>

                      <div className="mt-2.5">
                        <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
                      </div>
                    </button>

                    <div className="mt-3 border-t border-terracotta/10 pt-2.5">
                      <Link
                        to={`/workshops/${workshop.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-terracotta hover:text-terracotta-hover"
                      >
                        Xem hồ sơ xưởng
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
          </div>
        </aside>

        <section
          aria-label="Bản đồ vị trí các xưởng gốm"
          className="relative h-[460px] overflow-hidden rounded-2xl border border-terracotta/20 bg-brand-50 shadow-xs lg:col-span-8 lg:h-[620px]"
        >
          {isClient ? (
            <MapContainer
              center={BAT_TRANG_CENTER}
              zoom={15}
              scrollWheelZoom
              className="h-full w-full z-0"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapFlyController center={flyTarget} />
              {pinnedWorkshops.map((workshop) => (
                <Marker
                  key={workshop.id}
                  position={[workshop.latitude, workshop.longitude]}
                  icon={createPinIcon(workshop.accepting_visitors, selectedId === workshop.id)}
                  eventHandlers={{
                    click: () => setSelectedId(workshop.id),
                  }}
                >
                  <Popup>
                    <div className="min-w-[200px] space-y-2 py-1 font-sans">
                      <p className="font-serif text-base font-semibold text-charcoal">
                        {workshop.name}
                      </p>
                      <p className="text-xs text-muted">{workshop.address}</p>
                      <div>
                        <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
                      </div>
                      <Link
                        to={`/workshops/${workshop.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
                      >
                        Xem hồ sơ xưởng &rarr;
                      </Link>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">
              Đang khởi tạo bản đồ Bát Tràng...
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
