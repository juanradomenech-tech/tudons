# Tudons · notas para Claude

- Dueño: Juanra. **No abre Xcode**: todo se compila en GitHub Actions. Textos en español de España.
- Vale para cualquier evento: ningún evento real va fijo en el código. Los ejemplos son inventados y se rotulan así.
- Prompt y arquitectura aprobada (27-12-2026) en la carpeta del Mac `Apps/Tudons`: `PROMPT.md` y `ARQUITECTURA.md`.
- Repo público: ni claves, ni datos personales, ni GPX reales de Juanra.
- Identidad: colores de la paloma torcaz (pizarra #24364a, rosa #a8455c, fondo #eaf0f5). Bricolage Grotesque en títulos y Atkinson Hyperlegible Next en texto. Lo protagonista es el perfil. No usar el naranja ni la bola 8 de sus otras apps.
- La rampa rosa de pendientes está validada en claro y oscuro (un solo tono, contraste ≥ 2:1). Si se cambia, volver a validarla.

## Cálculos (`packages/core`)
- Recorrido remuestreado cada 20 m; altitud suavizada a ±60 m; el desnivel ignora cambios de menos de 4 m.
- Puertos: ≥ 800 m, ≥ 40 m y ≥ 3 % de media. Categoría = longitud (m) × pendiente (%): 8.000, 16.000, 32.000, 64.000 y 80.000. Es orientativa.
- `situar()` usa el avance previo para no fallar en bucles e idas y vueltas. En la fase 3 se copiará a Swift con los mismos casos de prueba.
- Horas de paso: reparto del tiempo objetivo según la pendiente (`factorPendiente`). Son coeficientes propios. Contrastados con una sola salida real de 48 km (27-12-2026): error medio de 0,7 min y máximo de 1,4. Repetir con salidas largas en la fase 4.

## Publicación
- Web: https://juanradomenech-tech.github.io/tudons/ (cada push a `main`; origen de Pages: GitHub Actions; `noindex`).

## Lecciones
- El trabajador de MapLibre se importa con `?url`. Con `?worker&url` Vite lo reempaqueta y el mapa falla con «e is not defined».
- `.maplibregl-map` fija `position: relative`: el contenedor necesita alto propio.
- No poner nada opaco encima del mapa: en Chrome sin pantalla recorta el lienzo.
- Errores dentro del formulario y nada de ejemplos en gris que parezcan datos.

## Antes de dar algo por terminado
`npm test`, `npm run build` y `pruebas/web/recorrido.py` sin errores de consola, y mirar las capturas.
