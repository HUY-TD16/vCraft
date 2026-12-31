import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import {
  ArrowRight,
  ChevronRight,
  Compass,
  ExternalLink,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  Search,
  Store,
  X,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ProtectedImage } from '@/components/ui/ProtectedImage';
import { WorkshopVisitorBadge } from '@/components/ui/StateBadge';
import { cn } from '@/lib/cn';
import { listPublicWorkshops } from '../../api/workshops.api';
import { workshopsQueryKeys } from '../../api/queryKeys';
import type { PublicWorkshopSummary } from '../../types/workshop.types';

const BAT_TRANG_CENTER: [number, number] = [20.9765, 105.9154];
const MAP_PAGE_LIMIT = 100;

type MapThemeId = 'google' | 'google_hybrid' | 'osm';

interface MapThemeOption {
  readonly id: MapThemeId;
  readonly label: string;
  readonly url: string;
  readonly subdomains?: readonly string[];
  readonly attribution: string;
}

const MAP_THEMES: readonly MapThemeOption[] = [
  {
    id: 'google',
    label: 'Bản đồ',
    url: 'https://mt{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps',
  },
  {
    id: 'google_hybrid',
    label: 'Vệ tinh',
    url: 'https://mt{s}.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps',
  },
  {
    id: 'osm',
    label: 'OSM',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
  },
];

function buildGoogleMapsUrl(
  latitude: number | null,
  longitude: number | null,
  address: string,
): string {
  const query =
    latitude !== null && longitude !== null
      ? `${latitude},${longitude}`
      : address || 'Làng gốm Bát Tràng, Gia Lâm, Hà Nội';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function createPinIcon(acceptingVisitors: boolean, selected: boolean): L.DivIcon {
  const fill = acceptingVisitors ? '#3a7d6b' : '#8c4623';
  const stroke = selected ? '#f3c16c' : '#ffffff';
  const width = selected ? 38 : 30;
  const height = selected ? 48 : 38;
  return L.divIcon({
    className: '',
    iconSize: [width, height],
    iconAnchor: [width / 2, height],
    popupAnchor: [0, -height + 4],
    html: `<svg width="${width}" height="${height}" viewBox="0 0 36 46" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(11,34,60,0.35));"><path d="M18 2C9.16 2 2 9.16 2 18C2 29.2 18 43 18 43C18 43 34 29.2 34 18C34 9.16 26.84 2 18 2Z" fill="${fill}" stroke="${stroke}" stroke-width="2.8"/><circle cx="18" cy="17.5" r="6" fill="#fbf8f4"/></svg>`,
  });
}

function MapFlyController({
  selectedId,
  center,
  selectionTick,
  resetTick,
  zoomAction,
  markerRefs,
}: {
  readonly selectedId: string | null;
  readonly center: [number, number] | null;
  readonly selectionTick: number;
  readonly resetTick: number;
  readonly zoomAction: { readonly dir: 1 | -1; readonly tick: number };
  readonly markerRefs: MutableRefObject<Map<string, L.Marker>>;
}) {
  const map = useMap();
  useEffect(() => {
    if (!selectedId || !center) return;
    const targetZoom = Math.max(map.getZoom(), 16);
    const markerPoint = map.project(center, targetZoom);
    const offsetCenter = map.unproject(
      L.point(markerPoint.x, markerPoint.y - 140),
      targetZoom,
    );
    map.flyTo(offsetCenter, targetZoom, { duration: 0.6 });
    const marker = markerRefs.current.get(selectedId);
    if (marker) {
      marker.openPopup();
    }
  }, [center, map, markerRefs, selectedId, selectionTick]);

  useEffect(() => {
    if (resetTick === 0) return;
    map.closePopup();
    map.flyTo(BAT_TRANG_CENTER, 15, { duration: 0.6 });
  }, [map, resetTick]);

  useEffect(() => {
    if (zoomAction.tick === 0) return;
    if (zoomAction.dir > 0) {
      map.zoomIn();
    } else {
      map.zoomOut();
    }
  }, [map, zoomAction]);

  return null;
}

export default function VillageMapPage() {
  const [searchParams] = useSearchParams();
  const initialWorkshopId = searchParams.get('workshop');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialWorkshopId);
  const [selectionTick, setSelectionTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);
  const [zoomAction, setZoomAction] = useState<{ readonly dir: 1 | -1; readonly tick: number }>({
    dir: 1,
    tick: 0,
  });
  const [mapThemeId, setMapThemeId] = useState<MapThemeId>('google');
  const [isClient, setIsClient] = useState(false);
  const markerRefs = useRef<Map<string, L.Marker>>(new Map());

  const activeTheme = MAP_THEMES.find((theme) => theme.id === mapThemeId) ?? MAP_THEMES[0];

  const selectWorkshop = (id: string) => {
    setSelectedId(id);
    setSelectionTick((prev) => prev + 1);
  };

  const resetMapCenter = () => {
    setSelectedId(null);
    setResetTick((prev) => prev + 1);
  };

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
                      onClick={() => selectWorkshop(workshop.id)}
                      className="flex w-full items-start gap-3 text-left"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-brand-100">
                        {workshop.avatar_url ? (
                          <ProtectedImage
                            src={workshop.avatar_url}
                            alt={workshop.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-brand-50 text-terracotta/55">
                            <Store className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="font-serif text-base font-semibold leading-snug text-charcoal">
                            {workshop.name}
                          </h2>
                          {!hasCoords && (
                            <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-muted">
                              Chưa ghim GPS
                            </span>
                          )}
                        </div>

                        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta/75"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2">
                            {workshop.address || 'Làng gốm Bát Tràng, Gia Lâm, Hà Nội'}
                          </span>
                        </p>

                        <div className="mt-2">
                          <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
                        </div>
                      </div>
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-terracotta/10 pt-2.5">
                      <Link
                        to={`/workshops/${workshop.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-terracotta hover:text-terracotta-hover"
                      >
                        Xem hồ sơ xưởng
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <a
                        href={buildGoogleMapsUrl(
                          workshop.latitude,
                          workshop.longitude,
                          workshop.address,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-cobalt hover:underline"
                      >
                        Google Maps
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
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
          <div className="pointer-events-none absolute right-3 bottom-6 z-[400] flex flex-col items-end gap-2">
            <div className="group pointer-events-auto relative flex items-center">
              <div
                role="group"
                aria-label="Chế độ giao diện bản đồ"
                className="pointer-events-none mr-1.5 flex origin-right scale-95 items-center gap-1 rounded-xl border border-stone-200 bg-surface/95 p-1 opacity-0 shadow-md backdrop-blur-md transition-all duration-150 group-focus-within:pointer-events-auto group-focus-within:scale-100 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:scale-100 group-hover:opacity-100"
              >
                {MAP_THEMES.map((theme) => {
                  const active = theme.id === mapThemeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMapThemeId(theme.id)}
                      className={cn(
                        'min-h-[34px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
                        active
                          ? 'bg-terracotta text-porcelain shadow-xs'
                          : 'text-charcoal/85 hover:bg-brand-50',
                      )}
                    >
                      {theme.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Đổi nền bản đồ"
                title={`Nền bản đồ: ${activeTheme.label}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-surface text-charcoal shadow-md transition-colors hover:bg-brand-50"
              >
                <Layers className="h-4 w-4 text-terracotta" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={resetMapCenter}
              aria-label="Về trung tâm Bát Tràng"
              title="Về trung tâm Bát Tràng"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-surface text-charcoal shadow-md transition-colors hover:bg-brand-50"
            >
              <LocateFixed className="h-4 w-4 text-terracotta" aria-hidden="true" />
            </button>

            <div className="pointer-events-auto flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-surface shadow-md">
              <button
                type="button"
                aria-label="Phóng to bản đồ"
                title="Phóng to"
                onClick={() => setZoomAction((prev) => ({ dir: 1, tick: prev.tick + 1 }))}
                className="flex h-10 w-10 items-center justify-center text-charcoal transition-colors hover:bg-brand-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="h-px bg-stone-200" />
              <button
                type="button"
                aria-label="Thu nhỏ bản đồ"
                title="Thu nhỏ"
                onClick={() => setZoomAction((prev) => ({ dir: -1, tick: prev.tick + 1 }))}
                className="flex h-10 w-10 items-center justify-center text-charcoal transition-colors hover:bg-brand-50"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {isClient ? (
            <MapContainer
              center={BAT_TRANG_CENTER}
              zoom={15}
              zoomControl={false}
              scrollWheelZoom
              className="h-full w-full z-0"
            >
              <TileLayer
                key={activeTheme.id}
                attribution={activeTheme.attribution}
                url={activeTheme.url}
                subdomains={activeTheme.subdomains ? [...activeTheme.subdomains] : ['a', 'b', 'c']}
                maxZoom={20}
              />
              <MapFlyController
                selectedId={selectedWorkshop?.id ?? null}
                center={flyTarget}
                selectionTick={selectionTick}
                resetTick={resetTick}
                zoomAction={zoomAction}
                markerRefs={markerRefs}
              />
              {pinnedWorkshops.map((workshop) => (
                <Marker
                  key={workshop.id}
                  ref={(instance) => {
                    if (instance) {
                      markerRefs.current.set(workshop.id, instance);
                    } else {
                      markerRefs.current.delete(workshop.id);
                    }
                  }}
                  position={[workshop.latitude, workshop.longitude]}
                  icon={createPinIcon(workshop.accepting_visitors, selectedId === workshop.id)}
                  eventHandlers={{
                    click: () => selectWorkshop(workshop.id),
                  }}
                >
                  <Popup maxWidth={260} minWidth={230} autoPan={false}>
                    <div className="w-[230px] space-y-2.5 py-1 font-sans">
                      <div className="h-28 w-full overflow-hidden rounded-xl bg-brand-100">
                        {workshop.avatar_url ? (
                          <ProtectedImage
                            src={workshop.avatar_url}
                            alt={workshop.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-brand-50 text-muted">
                            <Store className="h-6 w-6 text-terracotta/50" aria-hidden="true" />
                            <span className="text-[11px]">Xưởng gốm Bát Tràng</span>
                          </div>
                        )}
                      </div>
                      <p className="!m-0 font-serif text-base font-semibold leading-snug text-charcoal">
                        {workshop.name}
                      </p>
                      <p className="!m-0 text-xs leading-relaxed text-muted">{workshop.address}</p>
                      <div>
                        <WorkshopVisitorBadge acceptingVisitors={workshop.accepting_visitors} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Link
                          to={`/workshops/${workshop.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
                        >
                          Xem hồ sơ xưởng &rarr;
                        </Link>
                        <a
                          href={buildGoogleMapsUrl(
                            workshop.latitude,
                            workshop.longitude,
                            workshop.address,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-cobalt hover:underline"
                        >
                          Google Maps
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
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
