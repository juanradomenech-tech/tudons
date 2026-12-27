import { XMLParser, XMLValidator } from 'fast-xml-parser';
import type { MarcaGpx, PuntoGeo, PuntoRecorrido, Recorrido } from './tipos';

export type CodigoErrorGpx = 'no-es-gpx' | 'sin-recorrido';
export class ErrorGpx extends Error {
  constructor(public codigo: CodigoErrorGpx) { super(codigo); }
}

const lista = <T,>(x: T | T[] | undefined): T[] => (x === undefined || x === null ? [] : Array.isArray(x) ? x : [x]);

function punto(n: any): PuntoGeo | null {
  const lat = Number(n?.['@lat']), lon = Number(n?.['@lon']);
  if (n?.['@lat'] === undefined || n?.['@lon'] === undefined) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const cruda = n.ele;
  const ele = cruda === undefined || cruda === '' ? NaN : Number(cruda);
  return { lat, lon, ele: Number.isFinite(ele) ? ele : null };
}

/** Lee un GPX de recorrido (track o ruta). Con varios tracks, se queda con el que tiene más puntos. */
export function leerGpx(xml: string): { nombre: string | null; puntos: PuntoGeo[]; marcas: MarcaGpx[] } {
  const texto = xml.replace(/^\uFEFF/, '').trim();
  if (!texto || XMLValidator.validate(texto) !== true) throw new ErrorGpx('no-es-gpx');
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, removeNSPrefix: true }).parse(texto);
  const gpx = doc.gpx;
  if (gpx === undefined) throw new ErrorGpx('no-es-gpx');

  const candidatos: { nombre?: string; puntos: PuntoGeo[] }[] = [
    ...lista<any>(gpx?.trk).map((t) => ({ nombre: t?.name, puntos: lista<any>(t?.trkseg).flatMap((s) => lista<any>(s?.trkpt)).map(punto).filter((p): p is PuntoGeo => !!p) })),
    ...lista<any>(gpx?.rte).map((r) => ({ nombre: r?.name, puntos: lista<any>(r?.rtept).map(punto).filter((p): p is PuntoGeo => !!p) })),
  ];
  const mejor = candidatos.reduce<(typeof candidatos)[number] | null>((m, c) => (!m || c.puntos.length > m.puntos.length ? c : m), null);
  if (!mejor || mejor.puntos.length < 2) throw new ErrorGpx('sin-recorrido');

  const marcas = lista<any>(gpx?.wpt).flatMap((w) => {
    const p = punto(w);
    return p ? [{ nombre: String(w.name ?? w.desc ?? '').trim(), lat: p.lat, lon: p.lon }] : [];
  });
  const nombre = String(mejor.nombre ?? gpx?.metadata?.name ?? '').trim();
  return { nombre: nombre || null, puntos: mejor.puntos, marcas };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

/** Genera un GPX con el recorrido y los puntos clave, para cargarlo en un ciclocomputador. */
export function crearGpx(nombre: string, r: Recorrido, puntos: PuntoRecorrido[], enKm: (km: number) => { lat: number; lon: number }): string {
  const wpts = puntos.map((p) => {
    const { lat, lon } = enKm(p.km);
    return `  <wpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><name>${esc(p.nombre)}</name></wpt>`;
  });
  const trk = r.km.map((_, i) => `      <trkpt lat="${r.lat[i].toFixed(6)}" lon="${r.lon[i].toFixed(6)}">${r.ele.length ? `<ele>${r.ele[i].toFixed(1)}</ele>` : ''}</trkpt>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Tudons" xmlns="http://www.topografix.com/GPX/1/1">
${wpts.length ? wpts.join('\n') + '\n' : ''}  <trk>
    <name>${esc(nombre)}</name>
    <trkseg>
${trk.join('\n')}
    </trkseg>
  </trk>
</gpx>
`;
}
