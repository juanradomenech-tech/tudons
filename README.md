# Tudons

App para preparar, vivir y analizar cualquier marcha o competición ciclista, y para que familia y amigos sigan al ciclista en directo.

**Fase 1 (hecha):** crear eventos con un GPX, perfil, puertos, puntos del recorrido, horas de paso, márgenes de corte, exportar el GPX y salida simulada. Los datos se guardan solo en el dispositivo.

**Análisis (hecho):** importar FIT, GPX y ZIP, zonas, potencia, puertos y mejores marcas.

**Directo (programado):** acceso por SMS, seguidores y chat, con Firebase.

## Usar en el ordenador
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # cálculos del recorrido
npm run build
```
Prueba completa en navegador (necesita Python y Playwright):
```bash
npm run build && npx vite preview --port 4173 &
python3 pruebas/web/recorrido.py
```

## Carpetas
- `packages/core/`: cálculos, sin pantallas: GPX, distancia, desnivel, puertos, posición en el recorrido, tiempos y simulador.
- `src/`: pantallas. Los textos están en `src/i18n/es.ts`. Los datos pasan todos por `src/lib/eventos.ts`.
- `pruebas/`: GPX inventados y pruebas.

Mapa: MapLibre con OpenFreeMap y datos de OpenStreetMap.
