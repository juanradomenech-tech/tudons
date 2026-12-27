const R = 6371008.8;
const rad = (g: number) => (g * Math.PI) / 180;

export function distanciaM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = rad(bLat - aLat), dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Proyecta P sobre el segmento AB en un plano local. Devuelve la fracción (0–1) y la distancia en metros. */
export function proyectarEnSegmento(pLat: number, pLon: number, aLat: number, aLon: number, bLat: number, bLon: number) {
  const kx = R * rad(1) * Math.cos(rad(pLat)), ky = R * rad(1);
  const ax = (aLon - pLon) * kx, ay = (aLat - pLat) * ky;
  const dx = (bLon - aLon) * kx, dy = (bLat - aLat) * ky;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
  return { t, d: Math.hypot(ax + t * dx, ay + t * dy) };
}
