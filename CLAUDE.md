# Tudons · notas para Claude

- Dueño: Juanra. **No abre Xcode**: todo se compila en GitHub Actions. Textos en español de España.
- Vale para cualquier evento: ningún evento real va fijo en el código. Los ejemplos son inventados y se rotulan así.
- Prompt y arquitectura aprobada (27-12-2026) en la carpeta del Mac `Apps/Tudons`: `PROMPT.md` y `ARQUITECTURA.md`.
- Repo público: ni claves, ni datos personales, ni GPX reales de Juanra.
- **Diseño (decisión de Juanra, 27-12-2026): el de juanradomenech.com/ciclista.** Siempre oscuro: negro, tarjetas #151515, naranja #FF671F; Barlow Condensed (300/700/800) en mayúsculas espaciadas y Figtree (400/700); tarjetas rectas separadas 6 px con rejilla y trazado de la ruta; botones de píldora; bola 8 junto a «TUDONS». Fuente de los valores: `css/estilos.css` del repo `juanradomenech`.
- Diferencias a propósito, para que se lea al sol: texto negro sobre botón naranja y grises más claros que en la web. Sin nieve ni adornos de temporada.
- La rampa naranja de pendientes está validada sobre #0b0b0b (un solo tono, contraste ≥ 2:1). Si se cambia, volver a validarla.

## Cálculos (`packages/core`)
- Recorrido remuestreado cada 20 m; altitud suavizada a ±60 m; el desnivel ignora cambios de menos de 4 m.
- Puertos: ≥ 800 m, ≥ 40 m y ≥ 3 % de media. Categoría = longitud (m) × pendiente (%): 8.000, 16.000, 32.000, 64.000 y 80.000. Es orientativa.
- `situar()` usa el avance previo para no fallar en bucles e idas y vueltas. En la fase 3 se copiará a Swift con los mismos casos de prueba.
- Horas de paso: reparto del tiempo objetivo según la pendiente (`factorPendiente`). Son coeficientes propios. Contrastados con una sola salida real de 48 km (27-12-2026): error medio de 0,7 min y máximo de 1,4. Repetir con salidas largas en la fase 4.

## Salidas (análisis)
- Lector FIT propio (`fit.ts`). **No usar `@garmin/fitsdk` en el proyecto**: su licencia prohíbe distribuirlo y la web y el repo son públicos. Contrastado con el lector oficial en un FIT real del Edge 840 (6.916 registros idénticos, 27-12-2026).
- **Vatios: medias de 1 minuto o más con la energía acumulada** (campo 29), como hace Garmin. Los instantáneos pierden mensajes ANT+ y se quedaban un 4 % cortos. Los de menos de 1 minuto y las zonas usan los instantáneos.
- FTP: perfil → el puesto en el aparato (mensaje 7) → estimado. Se dice siempre de dónde sale.
- Todo se guarda en el dispositivo (IndexedDB): resumen, series y archivo original. Al cambiar un cálculo, subir `VERSION_CALCULO` y los resúmenes se rehacen solos.
- Misma salida = 80 % de tiempo en común. Manda la grabación con vatios; el pulso puede venir de otra, alineado por hora UTC. Nunca se promedian aparatos.
- Pausa = hueco de más de 10 s. En marcha = más de 3 km/h. Distancia y desnivel: los del dispositivo si los trae.
- FTP estimado = 95 % de los mejores 20 min de 90 días. Lo estimado siempre se rotula. Deriva solo con 40 min y esfuerzo parejo (normalizada/media ≤ 1,15).
- Mismo puerto = inicio y final a menos de 300 m y largo parecido (12 %).
- No usar los nombres registrados NP, IF y TSS. Los ejemplos nunca se mezclan con los datos reales.

## Publicación
- Web: https://juanradomenech-tech.github.io/tudons/ (cada push a `main`; origen de Pages: GitHub Actions; `noindex`).

## Lecciones
- El trabajador de MapLibre se importa con `?url`. Con `?worker&url` Vite lo reempaqueta y el mapa falla con «e is not defined».
- `.maplibregl-map` fija `position: relative`: el contenedor necesita alto propio.
- No poner nada opaco encima del mapa: en Chrome sin pantalla recorta el lienzo.
- Errores dentro del formulario y nada de ejemplos en gris que parezcan datos.

## Antes de dar algo por terminado
`npm test`, `npm run build` `pruebas/web/recorrido.py` y `pruebas/web/salidas.py` (antes, `npx vite-node pruebas/generar-fit.ts`) sin errores de consola, y mirar las capturas.
