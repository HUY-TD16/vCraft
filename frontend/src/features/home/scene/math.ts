export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleTrack<T extends { readonly p: number }>(
  track: readonly T[],
  p: number
): { readonly a: T; readonly b: T; readonly t: number } {
  if (p <= track[0].p) return { a: track[0], b: track[0], t: 0 };
  const last = track[track.length - 1];
  if (p >= last.p) return { a: last, b: last, t: 0 };
  for (let i = 0; i < track.length - 1; i++) {
    const cur = track[i];
    const next = track[i + 1];
    if (p >= cur.p && p <= next.p) {
      const t = smoothstep(cur.p, next.p, p);
      return { a: cur, b: next, t };
    }
  }
  return { a: last, b: last, t: 0 };
}
