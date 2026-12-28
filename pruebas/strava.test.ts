import { readFileSync } from 'node:fs';
import { gzipSync, strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { enBici, indiceZip, leerCsv, sacar } from '../src/lib/strava';
const csv = 'ID de actividad,Fecha,Nombre,Tipo de actividad,Descripción,Nombre de archivo\n1,"4 ene 2020, 9:00:00","Ruta, con ""amigos""",Bicicleta,"dos\nlíneas",activities/1.fit.gz\n2,x,Correr,Carrera,,activities/2.fit.gz\n3,x,Gravel,Gravel Ride,,activities/3.gpx\n4,x,A mano,Ride,,\n5,x,Rara,Pedalada,,activities/5.fit.gz\n';
describe('archivo de Strava', () => {
  it('entiende el CSV con comillas y saltos de línea', () => { const l = leerCsv(csv); expect(l).toHaveLength(6); expect(l[1][2]).toBe('Ruta, con "amigos"'); expect(l[1][4]).toBe('dos\nlíneas'); });
  it('elige solo la bici, en cualquier idioma', () => { expect([...enBici(csv)!]).toEqual(['activities/1.fit.gz', 'activities/3.gpx', 'activities/5.fit.gz']); expect(enBici('a,b\n1,2')).toBeNull(); });
  it('lee el índice y saca un archivo sin abrir el resto', async () => { const b = readFileSync('pruebas/fit-web/rodillo.fit'), gz = gzipSync(b), f = new Blob([zipSync({ 'activities.csv': strToU8(csv), 'activities/1.fit.gz': [gz, { level: 0 }], 'media/ñ.jpg': new Uint8Array(5e5) }) as BlobPart]); const ix = await indiceZip(f); expect(ix.map((e) => e.nombre)).toEqual(['activities.csv', 'activities/1.fit.gz', 'media/ñ.jpg']); expect(new TextDecoder().decode(await sacar(f, ix[0]))).toBe(csv); expect(await sacar(f, ix[1])).toEqual(gz); });
  it('avisa si no es un ZIP o está cortado', async () => { await expect(indiceZip(new Blob(['hola']))).rejects.toThrow(); const z = zipSync({ 'a.csv': strToU8(csv) }); await expect(indiceZip(new Blob([z.slice(0, z.length - 30) as BlobPart]))).rejects.toThrow(); });
});
