import { lerp, sampleTrack, smoothstep } from './math';

export const THEME_LUMINANCE_THRESHOLD = 0.32;
export const HERO_NAVY_MARBLE_THRESHOLD = 0.35;

export interface BackgroundColorStop {
  readonly p: number;
  readonly hex: string;
  readonly rgb: readonly [number, number, number];
}

// vCraft Bát Tràng Ceramic Palette: Navy Marble (#0B223C) -> Slate Mist (#7C8F9F) -> Warm Porcelain (#FBF8F4) -> Kiln Charcoal (#120E0C)
export const BG_COLOR_STOPS: readonly BackgroundColorStop[] = [
  { p: 0.0, hex: '#0B223C', rgb: [11, 34, 60] },
  { p: 0.09, hex: '#0B223C', rgb: [11, 34, 60] },
  { p: 0.14, hex: '#7C8F9F', rgb: [124, 143, 159] },
  { p: 0.175, hex: '#FBF8F4', rgb: [251, 248, 244] },
  { p: 0.30, hex: '#FBF8F4', rgb: [251, 248, 244] },
  { p: 0.365, hex: '#120E0C', rgb: [18, 14, 12] },
  { p: 1.0, hex: '#120E0C', rgb: [18, 14, 12] },
];

export function computeMarbleMix(p: number): number {
  return 1.0 - smoothstep(0.09, 0.165, p);
}

function srgbChannelToLinear(channel8Bit: number): number {
  const c = channel8Bit / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export interface FallbackThemeSample {
  readonly cssColor: string;
  readonly luminance: number;
  readonly marbleMix: number;
}

/**
 * Nội suy màu nền và hệ số marble cho nhánh CSS fallback theo cùng mốc BG_COLOR_STOPS của WebGL.
 */
export function sampleFallbackTheme(p: number): FallbackThemeSample {
  const seg = sampleTrack(BG_COLOR_STOPS, p);
  const r = Math.round(lerp(seg.a.rgb[0], seg.b.rgb[0], seg.t));
  const g = Math.round(lerp(seg.a.rgb[1], seg.b.rgb[1], seg.t));
  const b = Math.round(lerp(seg.a.rgb[2], seg.b.rgb[2], seg.t));

  const luminance =
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b);

  return {
    cssColor: `rgb(${r}, ${g}, ${b})`,
    luminance,
    marbleMix: computeMarbleMix(p),
  };
}
