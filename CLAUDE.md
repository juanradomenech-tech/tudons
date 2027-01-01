# Tudons · notas para Claude

- Dueño: Juanra. **No abre Xcode**: todo se compila en GitHub Actions. Textos en español de España.
- Vale para cualquier evento: ningún evento real va fijo en el código. Los ejemplos son inventados y se rotulan así.
- Prompt y arquitectura aprobada (27-12-2026) en la carpeta del Mac `Apps/Tudons`: `PROMPT.md` y `ARQUITECTURA.md`.
- Repo público: ni claves, ni datos personales, ni GPX reales de Juanra.
- **Diseño (decisión de Juanra, 27-12-2026): el de juanradomenech.com/ciclista.** Oscuro de fábrica (desde el 29-12-2026 hay también modo día): negro, tarjetas #151515, naranja #FF671F; Barlow Condensed (300/700/800) en mayúsculas espaciadas y Figtree (400/700); tarjetas con esquinas redondeadas de 14 px (`--radio`, decisión de Juanra del 31-12-2026; `.frases` no, que solo tiene líneas arriba y abajo; dos `.datos` seguidos se separan 12 px) separadas 6 px con rejilla y trazado de la ruta; botones de píldora; bola 8 junto a «TUDONS». Fuente de los valores: `css/estilos.css` del repo `juanradomenech`.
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
- Se enseña todo lo que traiga el FIT: también temperatura, cambio electrónico (sucesos 42 y 43), calorías, bajada, batería y, si hay, respiración y pedaleo (estos dos, sin probar con un archivo real). Lo que falte se nombra: «no trae pulso, vatios ni cadencia».
- No usar los nombres registrados NP, IF y TSS. Los ejemplos nunca se mezclan con los datos reales.

## Directo (seguidores y chat)
- Sin funciones de servidor: los permisos están en `database.rules.json` y se publican en la consola de Firebase. Cambiarlos exige pasar `pruebas/reglas`.
- Solo `src/lib/nube/firebase.ts` conoce Firebase. `VITE_NUBE=local` usa un servidor de mentira (código 123456) para probar en un navegador; `VITE_EMULADOR=1`, el emulador oficial, que corre en GitHub Actions (`directo.yml`) porque aquí no se puede descargar.
- Entrar en un evento: la persona escribe el código en `entradas/` (nadie puede leerlo) y su ficha en `miembros/`; las reglas lo comparan con `invitaciones/`. Quitar a alguien lo veta.
- Se guarda solo la última posición, sin historial. Sin datos en 2 minutos = «Sin señal». El teléfono nunca se copia a la base de datos.
- Chat: identificador creado en el móvil, para que no llegue dos veces. Se cierra 24 h después del evento y las reglas dejan de mostrarlo a los 30 días; **el borrado automático en el servidor está pendiente**.
- Pueblos y puertos (`core/lugares.ts`, `Lugares.tsx`): Overpass (OpenStreetMap) solo al pulsar el botón; en ida y vuelta, un punto por cada paso. Se guardan como tipo «otro»: un tipo nuevo rompería las versiones de la app ya instaladas. Las fuentes naturales no se proponen porque no se sabe si son potables.
- **Probado en la calle el 28-12-2026** (iPhone 18 Pro, 1.0 (10), 30,5 km): los avisos de paso suenan con la pantalla apagada. Falta comprobar «Parado» con el iPhone quieto (1.0 (12)) y medir la batería.
- **Autopausa** (`core/pausa.ts`, pedida por Juanra el 28-12-2026): con «desde que salgo», las paradas (menos de 3 km/h, el mismo límite que el análisis) no cuentan en avisos, lista, curva ni puertos; la hora prevista se retrasa con ellas. Con «hora oficial» sí cuentan. «Cómo fue» enseña el tiempo en marcha igual que Garmin y, aparte, el total.
- El título del aviso empieza por la diferencia en emojis (`difEmoji`: ➕ por encima del tiempo objetivo, ➖ por debajo, ✅ clavado), porque la letra de las notificaciones de iOS y del Garmin no se puede agrandar. El texto la repite en palabras por si el Edge no dibuja los emojis (sin comprobar).
- «Cómo fue» (`core/realizado.ts`, `lib/realizado.ts`, `ComoFue.tsx`): la página del evento compara lo previsto con la salida grabada ese día que mejor sigue el recorrido (al menos la mitad). Mismo cálculo que los avisos de paso (`crearSeguidor` + `crearPasos`), así que los dos dan lo mismo. Nada se guarda: se calcula al abrir. Sin grabación, se enseñan los pasos que guardó el directo en ese iPhone.
- Invitar (`Invitar.tsx`): el mensaje sale del móvil del ciclista por WhatsApp o SMS (`wa.me`, `sms:`), sin coste ni servidor. El número no se guarda. En el iPhone, `Contacto` (packages/gps) abre la agenda del sistema sin pedir permiso.
- El tipo de los puntos de un GPX se deduce del nombre (`tipoDeNombre`), también al leer los ya guardados o compartidos.
- Avisos de paso (`core/pasos.ts`, `lib/pasos.ts`): al cruzar cada punto se dice la diferencia con el objetivo en pantalla, por aviso local (con `sound: 'default'`; sin él iOS lo da mudo) y en el chat. Cada evento elige `desde`: «salgo» (por defecto, cuenta al echar a rodar) u «oficial» (horas de la lista; salir tarde cuenta, si se sale a menos de 1 h). Va solo en el evento del ciclista, no en el directo: las reglas de `eventos/` no admiten campos nuevos. Puntos a menos de 150 m: un solo aviso. Los pasos se guardan solo en el dispositivo.
- En la web, el GPS exige pantalla encendida. El segundo plano llega con la app de iPhone.
- La clave web va en la variable `VITE_FIREBASE_API_KEY` del repositorio, nunca en el código.

## Cuenta y datos guardados
- Se entra con Google, correo y contraseña o móvil. Son la misma cuenta solo si se unen en Perfil → «Formas de entrar».
- `cuenta.ts` iguala dispositivo y cuenta: cada dato lleva `mod` (hora del último cambio) y gana el más reciente; lo borrado deja marca. De las salidas se guarda una ficha y el archivo original (`cuentaArchivos`, GZ en base64); el resto se recalcula.
- Son datos de salud: solo se guardan si la persona lo acepta (`usuarios/{uid}/datos`), y las reglas lo exigen. Se puede retirar en Perfil.
- Al cerrar sesión se quitan del dispositivo, después de guardarlos.
- Todo lo que escriba en el almacén desde la red pasa por `enCola`.
- App de iPhone: con acceso de Google, Apple pide ofrecer también «Entrar con Apple» u otra opción equivalente.

## Garmin automático (solo la cuenta de Juanra)
- «Enviar a Garmin» (evento): en el móvil abre el menú de compartir con el GPX para elegir Garmin Connect; en el ordenador se descarga. Para mandarlo solo hace falta la Courses API, que viene en el nivel Starter (pendiente).
- `functions/`: `traerGarmin` consulta cada hora con la clave personal de Garmin (secreto `GARMIN_PERSONAL_API_KEY` en Secret Manager; caduca como máximo al año). Es de solo lectura y sus términos prohíben usar claves de otras personas: para más usuarios hace falta el nivel Starter.
- `servidor/garmin/uid` dice de quién es. El servicio guarda `garmin/{uid}` (índice y estado) y `garminFit/{uid}` (ZIP original en base64). Solo los lee su dueño.
- La app carga las salidas del periodo elegido en Mis salidas (semana, mes, año, todo o fechas; `src/lib/periodo.ts`), y totales, barras y lista siguen esa selección. Lo borrado se apunta en `garminOmitidas` y no vuelve.
- Despliegue: `firebase deploy --only functions` desde Cloud Shell; sin claves en GitHub.
- El servicio cuenta primero todas las actividades en bici (`estado.total`) y luego baja las que falten, hasta 400 por consulta o 7 minutos. Un fallo suelto se intenta tres veces. Mis salidas enseña «X de Y», las que faltan y por qué, y «Cargar todas».
- Comprobado el 27-12-2026 con datos reales: 48 salidas en la primera consulta; después Garmin respondió 429 (límite) y el historial sigue en la consulta de cada hora.
- La cuenta interna `…-compute@` necesita dos papeles que Google ya no da por defecto: `cloudbuild.builds.builder` (construir) y `firebasedatabase.admin` (leer y escribir). Estado: `functions/estado.sh`.

## Rumbo (Juanra, 27-12-2026)
- Tudons es un centro de datos de distintas fuentes y aparatos para analizar el rendimiento del ciclista y mejorarlo. «Cuerpo» reúne lo que no es una salida (hoy, WHOOP; después, Apple Watch y otras); «Salidas», lo que sí. Arriba en Salidas van los totales, medias y marcas de todo lo cargado.
- Cada dato dice de qué aparato sale. No se promedian aparatos.

## Carga y recuperación (`src/lib/forma.ts`, arriba en Cuerpo)
- Compara los últimos 7 días con los 30 anteriores de la misma persona. Señales: recuperación en rojo (< 34 %), variabilidad y pulso en reposo a más de media desviación típica de lo normal, sueño 45 min por debajo o menos de 6 h, y carga de 7 días un 30 % por encima de la media de las 4 semanas anteriores.
- Aflojar: recuperación en rojo, dos señales del cuerpo, o una del cuerpo y la carga. Los umbrales son criterio propio, orientativo. Sin datos suficientes no se dice nada. Siempre se enseñan los motivos; nunca se diagnostica.
- Salidas sin vatios: carga estimada con la carga por hora habitual, y se dice.

## WHOOP (cualquier cuenta)
- API v2 con OAuth. `functions/whoop.js`: `whoop` (conectar y desconectar) y `sincronizarWhoop` (cada hora). Secretos `WHOOP_CLIENT_ID` y `WHOOP_CLIENT_SECRET`. Dirección de vuelta: `https://tudons.juanradomenech.com/`, exacta.
- Claves de cada persona en `servidor/whoop/{uid}` (nadie las lee); datos en `whoop/{uid}`: `dias` (c ciclo, r recuperación, s sueño) y `entrenos`. La clave de renovación cambia en cada uso.
- WHOOP no da el pulso segundo a segundo: solo media, máximo y zonas por entreno. Se rotula siempre «WHOOP» y no entra en los cálculos de Tudons.
- El código de vuelta solo se acepta si ese navegador empezó la conexión. Al desconectar o borrar la cuenta se retira el permiso y se borra todo.
- Comprobado el 27-12-2026 con datos reales: 14 de 14 salidas coinciden al minuto con su entreno. App de WHOOP en «Sandbox»: 10 personas; con 5 conectadas se puede pedir la ampliación a 100.
- Error 400 «Cookie Too Large» en api.prod.whoop.com: se arregla borrando las cookies de whoop.com del navegador.
- Se trae todo el historial y todos los campos de la API (también pasos y medidas). Al añadir un campo, subir `VERSION` en `functions/whoop.js` y se vuelve a traer todo.
- **La API de WHOOP no da la noche por tramos**, solo el total de cada fase (comprobado el 28-12-2026). El gráfico de la noche (`Hipnograma`) sale de Apple Salud (`TudonsSalud`, `lib/salud.ts`, `core/noche.ts`): solo lectura, solo en la app, sin guardar ni enviar nada. En la web se ven los totales. Nunca se dibuja una noche inventada. Si reloj y WHOOP escriben la misma noche, se usa la fuente con más tramos.
- **Apple Watch** (`Reloj.tsx`, `TudonsSalud.medidas`): no hay app de reloj; se lee de Apple Salud con el mismo permiso que el sueño. Un valor por día, solo de fuentes de Apple (`com.apple.health…`), para no repetir WHOOP ni Garmin. SDNN (Apple) y RMSSD (WHOOP) no son comparables: nunca se mezclan. Las subidas a TestFlight gastan cupo de GitHub (12 $ al mes para todas las apps): agrupar cambios en pocas subidas.
- Apple exige `NSHealthUpdateUsageDescription` en Info.plist aunque la app solo lea de Salud: sin él rechaza la subida (28-12-2026).
- **Healthspan (edad WHOOP y ritmo de envejecimiento) no está en la API** (comprobado el 27-12-2026 en su OpenAPI y su lista de cambios): se apunta a mano en `healthspan/{uid}/{fecha}`.
- Pruebas: `pruebas/whoop.test.ts` y `pruebas/web/whoop.py` (`VITE_NUBE=local`).

## App de iPhone (`ios/`, Capacitor 9)
- `com.juanradomenech.tudons`, solo iPhone, iOS 16 o posterior. Mismo código que la web; lo propio del iPhone está en `src/lib/nativo.ts` y `packages/gps` (GPS en Swift con permiso «Mientras se usa», sigue con la pantalla apagada).
- Acceso con Google, Apple y móvil mediante `@capacitor-firebase/authentication` (`skipNativeAuth`): devuelve una credencial que se usa en el SDK web. Dentro de la app, Firebase Auth se abre con `initializeAuth`, nunca `getAuth`.
- WHOOP vuelve a la web y la web abre `tudons://whoop` (estados que empiezan por «i»).
- `iphone.yml` (rama `iphone`): compila para el simulador sin firmar y deja capturas en la rama `capturas-iphone`. `testflight.yml`: firma y sube; se lanza a mano y necesita los secretos. `GoogleService-Info.plist` nunca se guarda en el repo: lo coloca `scripts/ios_firebase.py`.
- **TestFlight (decisión de Juanra, 27-12-2026):** se firma desde la rama `tudons` del repo privado `personal-health`, que tiene los secretos y `GoogleService-Info.plist`. Para subir una versión: poner en `version.txt` el commit de este repo y hacer push a esa rama. App Store Connect 6852866076, SKU `tudons-ios`; grupo interno «Juanra» con distribución automática. App de Firebase para iOS: `1:797921164859:ios:177e92dca9b219ce3de61e`.
- La CLI de Capacitor pide Node 24. Compilado y abierto en simulador el 27-12-2026; sin probar en un iPhone real.
- Pendiente: avisos push, enlaces universales, borrado del chat a los 30 días, y pasar a la cuenta las noches de Apple Salud para verlas en la web (pide permiso aparte).

## Copia de datos
- Perfil → «Guardar copia» crea un ZIP con eventos, salidas (con sus originales) y perfil; «Recuperar copia» añade lo que falte, sin cambiar lo que hay. Prueba: `pruebas/web/copia.py`.
- Los datos van ligados a la dirección de la web: cambiar de dominio exige guardar la copia antes.

## Publicación
- Web: https://tudons.juanradomenech.com (CNAME en Arsys, dominio en GitHub Pages; github.io/tudons redirige; cada push a `main`; origen de Pages: GitHub Actions; `noindex`).

## Lecciones
- Barras: siempre con `Barras.tsx`, que mide el hueco y enseña la cifra entera, redondeada o ninguna. En rejillas, `minmax(0, 1fr)`: con `1fr` una cifra larga ensancha su columna. Probar a 393 px con un año de datos (`periodo.py` comprueba solapes).
- Tareas programadas a minuto fijo: con «every 60 minutes» cada despliegue reinicia la cuenta.
- El trabajador de MapLibre se importa con `?url`. Con `?worker&url` Vite lo reempaqueta y el mapa falla con «e is not defined».
- `.maplibregl-map` fija `position: relative`: el contenedor necesita alto propio.
- No poner nada opaco encima del mapa: en Chrome sin pantalla recorta el lienzo.
- Errores dentro del formulario y nada de ejemplos en gris que parezcan datos.

## Antes de dar algo por terminado
`npm test`, `npm run build` `pruebas/web/recorrido.py` y `pruebas/web/salidas.py` (antes, `npx vite-node pruebas/generar-fit.ts`) sin errores de consola, y mirar las capturas.

## Suscripción (28-12-2026, apagada)
- 2,99 €/mes y 29,99 €/año (`tudons.mensual`, `tudons.anual`, grupo «Tudons», solo España). Ingreso según Apple: 2,10 € y 21,02 €. Creadas en App Store Connect con `productos.mjs` (rama `tudons` de personal-health); les falta la captura de revisión y no se han enviado.
- 30 días gratis desde el alta en Tudons (no es una oferta de Apple), o desde que se encienda si la cuenta ya existía. Los seguidores no pagan. Al terminar se conserva y se ve todo; no se pueden crear eventos, compartirlos ni importar archivos. Un evento ya compartido sigue funcionando.
- Interruptor: `ajustes/suscripcion` = `{activa, desde}` en la base de datos (solo servidor). Sin `activa: true` no se ve ni se limita nada. **No encender sin el ok de Juanra.**
- `suscripciones/{uid}`: `alta` (la pone la app una vez, con la hora del servidor), `siempre` (Juanra), `probar` (enseña la suscripción a una sola cuenta con el cobro apagado), `hasta`, `producto`, `renueva`, `entorno`. El mismo cálculo está en `src/lib/suscripcion.ts` y en `database.rules.json`: cambiar los dos a la vez.
- Servidor: `functions/suscripcion.js` comprueba la firma de Apple; funciones `suscripcion` (activar y restaurar) y `avisosApple` (avisos de la App Store, versión 2). `servidor/compras/{id}` dice de quién es cada compra.
- La web no enlaza a ningún pago (Apple rechazó otra app por eso, norma 3.1.1).

## Eventos: próximos y realizados (28-12-2026)
- `repartir()` en `src/lib/eventos.ts`: próximos del más cercano al más lejano; realizados del más reciente al más antiguo. Uno de hoy pasa a realizado cuando hay una salida que sigue su recorrido o el iPhone marcó la meta (`hechosHoy`).

## Otras marcas (investigado el 28-12-2026, sin programar)
- Ya funciona a mano con cualquiera: importar su FIT, GPX o ZIP. Los sensores (potenciómetro, pulso, cadencia) vienen dentro del archivo del ciclocomputador.
- Wahoo (cloud-api.wahooligan.com): alta inmediata en modo de pruebas (250 peticiones al día), OAuth, aviso al terminar la salida y FIT. Producción, con revisión.
- Hammerhead Karoo: cuenta de desarrollador y aceptar su licencia. Polar AccessLink: alta libre, últimos 30 días. Suunto y COROS: solicitud y revisión.
- Las altas y las licencias las acepta Juanra; las credenciales van a Secret Manager (sin el secreto creado, el despliegue de funciones falla).

## Conectores y menú (28-12-2026)
- `/conectores` (`src/pantallas/Conectores.tsx`, filas `Conector`) reúne Garmin, WHOOP, Apple Watch e importar archivos. Cuerpo y Salidas solo enseñan datos. Lo nuevo que se pueda conectar va aquí. WHOOP vuelve a `#/conectores`.
- El menú tiene cuatro opciones (Eventos, Salidas, Conectores y Perfil): arriba en pantallas anchas; abajo, fijo y con iconos, hasta 640 px. Más de cinco no cabrían.
- 28-12-2026: «Cuerpo» es ahora la portada (`/`, título «Tu estado», `src/pantallas/Cuerpo.tsx`), sin opción de menú: se llega con el logotipo. Encima, el próximo evento. Los eventos están en `/eventos`.

## Plazas de WHOOP y Apple Salud (28-12-2026)
- WHOOP admite 10 personas (`PLAZAS` en `functions/whoop.js`). Para pedir 100 exige 5 conectadas; había 1. Llenas, `empezar` devuelve `lleno` y Conectores propone Apple Salud.
- Apple Salud vale para cualquier aparato que escriba ahí. Cada medida sale de un solo aparato (`elegirSerie`): Apple si tiene datos de las dos últimas semanas; si no, el más reciente. Con WHOOP conectado directamente no se enseña lo que WHOOP guarda en Salud. Las noches sin fases se enseñan sin gráfico.
- Garmin Connect Developer Program (Starter): solicitud enviada por Juanra el 28-12-2026. Wahoo: preguntado por su acuerdo antes de aceptarlo (solicitud 2355504).

## Dibujar recorridos (28-12-2026)
- En «Crear evento», «Dibujarlo en el mapa» (`src/componentes/Trazar.tsx`, `src/lib/trazado.ts`, `packages/core/src/trazado.ts`). No usa Google Maps: sus condiciones prohíben mostrar sus rutas en otro mapa y guardar las coordenadas más de 30 días.
- Calcula con el servidor público de Valhalla (FOSSGIS, unas décimas por consulta); si no responde, con BRouter (el público iba a 3-6 s y rechazaba tramos el 28-12-2026). Busca con Nominatim, solo al pulsar. **Antes de cobrar o de tener muchos usuarios: servidor propio** (los dos son libres) y otro buscador.
- 28-12-2026: Juanra quiere que por ahora los cambios vayan solo a la web, sin subir TestFlight, para no gastar en GitHub.

## Sueño: círculo y mes (28-12-2026)
- Visión de Juanra: Tudons es un «Cycling Data Center». `src/componentes/MesSueno.tsx`: `Rosco` (reparto de la noche, incluido el tiempo despierto) y `MesSueno` (fases por día, mes a mes; el día es el de despertarse). El mes sale solo de WHOOP o solo de Apple Salud, nunca mezclado.
- «Tu mes» (`MesDatos.tsx`, `src/lib/mesDatos.ts`): carga en bici, esfuerzo, recuperación y sueño por días, alineados. El día es el de despertarse; el esfuerzo de hoy no entra en la media.
- «Tu potencia, mes a mes» (`Potencia.tsx`, `src/lib/potencia.ts`): mejores 1, 5, 20 y 60 min de cada mes. Dato de Juanra: FTP 240 W de una prueba con Garmin de enero de 2025; sus últimos 90 días estiman 180 W.
- «Carga y recuperación» se ve por días (por defecto: es «Tu mes», `MesDatos.tsx`, dentro de este bloque), semanas (8) o meses (12). Juanra no quiere perder los días. `Paneles.tsx` es el gráfico común: columnas alineadas, una medida por panel, el sueño por fases y lo que está en curso, hueco.
- Orden de la portada (lo pidió Juanra): consejo, cómo estás hoy, última noche, reloj, Healthspan, «Carga y recuperación», «Forma, fatiga y frescura», «Suave, medio y fuerte», evolución (con las medias plegadas), entrenos, «Este año contra los anteriores» y, la última, la potencia. Las medidas de WHOOP están en Perfil.
- `Curva.tsx` + `src/lib/forma42.ts`: medias exponenciales de 42 y 7 días; la frescura de un día es la de la víspera; las 6 primeras semanas no se enseñan; con un evento a 60 días o menos, previsión con la carga media de 28 días.
- `Intensidad.tsx` + `src/lib/intensidad.ts`: segundos por vatio y por pulsación de cada salida, calculados una vez y guardados en `tudons-histogramas` (IndexedDB). No subir `VERSION_CALCULO` por algo así: rehace de golpe todas las salidas. Suave/medio/fuerte agrupa las zonas (75 y 105 % del FTP; 70 y 80 % del pulso máximo).
- `Anios.tsx` + `src/lib/anios.ts`: acumulado por años con las fechas alineadas (año de 366 días).
- **Strava** (`src/lib/strava.ts`, `Strava.tsx`, prueba `pruebas/web/strava.py`): sin API, a propósito. Sus normas (API Policy, junio de 2026) prohíben guardar los datos más de 7 días, analizarlos y juntarlos con otros. Se importa el ZIP que Strava entrega a cada persona, leyendo solo el índice y las salidas en bici.
- Portada: `Indice.tsx` (atajos fijos a los bloques que haya), un solo mensaje de hoy (`Consejo`: señales, frescura y evento a 60 días o menos; con frescura por debajo de −10 nunca dice «aprieta», y por debajo de −20 dice al menos «calma»), `Avisos.tsx` (salidas seguidas sin vatios, noche que no llega) y una frase con lo principal en cada gráfico (`src/lib/frases.ts`).
- Pantalla del evento: «Antes de salir» (`Previo.tsx`, `src/lib/previo.ts`: objetivo contra salidas parecidas del último año, tu subida habitual contra el plan, frescura prevista, potenciómetro y directo sin activar) y «El tiempo en tu evento» (`Meteo.tsx`, `src/lib/meteo.ts`: MET Norway, CC BY 4.0, a la hora de paso por salida, punto más alto y meta, pegada al perfil y con su misma escala (`Franja`, `porZonas`), el tiempo de cada zona cada media hora, o cada cuarto en salidas de hasta hora y media; prueba `pruebas/web/meteo.py`). MET Norway pide servidor propio si crece el uso.
- **Pico de forma** (`src/lib/pico.ts`, `PicoForma.tsx`, pruebas `pico.test.ts` y `pruebas/web/pico.py`): el corazón de Tudons, según Juanra. `planear` va hacia atrás desde la fecha: 3 semanas de subir y 1 de valle, y puesta a punto de 7 a 14 días con la mitad de carga (Bosquet 2007, Wang 2023). Prueba varios crecimientos y se queda con la `punta` (forma − fatiga/3, Banister) más alta que respete los topes: 6 puntos de forma por semana, frescura ≥ −30, un 25 % sobre su mejor mes y sus horas (+15 % si no pone límite). Se recalcula cada día; `hoyToca` recorta hoy con las señales de WHOOP. Se guarda en el perfil (`Ciclista.pico`); la app 1.0 (17) no lo conoce y, si guarda el perfil, no debe borrarlo (`cuenta.ts`). Es orientativo: nunca diagnostica. El gráfico se ve entero, por mes, quincena (1-15 y 16-fin) o semana (`ventana`), siempre empezando en hoy.
- **Tests de 20 minutos**: el plan pone uno cada cuatro semanas, al final del valle, y el primero antes si hace más de 35 días del último. Se confirman a mano (`dudosas` pregunta por los 20 minutos que destacan): `Ciclista.tests` y, si es reciente, FTP = 95 %. Con 4 en un año, `aprende` ajusta las duraciones y el peso de la fatiga, con castigo por alejarse de 42/7/⅓; si los vatios no siguen a la carga, no toca nada. Comprobado el 28-12-2026: sin tests, el modelo no predice los mejores 5 y 20 minutos de Juanra dentro de cada etapa.
- Perfil del evento: la hora de paso va debajo de cada kilómetro rotulado (`hora` en `Perfil.tsx`), al deslizar y en «Ver la hora de cada kilómetro». Todas salen de `repartirTiempo`: no interpolar horas por distancia.
- «?» (`Duda.tsx`): glosario único en `t.que`; se abre al pasar por encima, con el teclado o al tocar, en cristal translúcido (Juanra no quiere el fondo blanco). `Dato` lo pone con `q`.
- Gráfico del pico: en Mes, Quincena y Semana se desplaza de lado (contenedor nativo `.pi-r`, SVG fijo dentro que solo pinta lo visible; `off` = días escondidos). Tocar una barra abre su salida (o el evento, si es futuro); al volver, la vista se recupera de sessionStorage. En Todo, la salida se abre con el enlace del día.
- Salida: bloque «Esta salida en tu preparación» (`Preparacion.tsx`, `src/lib/preparacion.ts`): cómo se llegaba, qué tocaba y reparto suave/medio/fuerte frente a las seis semanas de antes. «Tocaba» no se guarda: se recalcula con los datos de antes de salir y con el plan de aquel día (`pico.desde` y `pico.antes`; primer día, 28-12-2026). WHOOP en la salida lleva la media de 30 días. Los eventos de hoy ya corridos siguen contando como evento en el plan (`fijosDe`).
- Comer y beber (`Comida.tsx`, `src/lib/comida.ts`): carga de los días de antes, comida previa, tomas y rellenos con su hora y km, sales y recuperación. Cifras y fuentes, en la cabecera de `comida.ts`; topes que no se tocan: 90 g de hidratos y 800 ml por hora. Ajustes en `Ciclista.come` (viajan con la cuenta y la copia). La portada lo recuerda en «Hoy toca» y en los próximos 7 días. Prueba: `pruebas/web/comida.py`.
- Franja de comer y beber (`FranjaComida.tsx`): entre las horas del perfil y el tiempo, con la escala del perfil. Lo que se pisaría se junta con «×n».
- Evento ya hecho: debajo de «Cómo fue» va lo mismo que en la salida (`PreparacionEvento`: preparación y WHOOP con medias).
- Cifras: siempre encima de su texto (en `.datos`, primero `dt` y luego `dd`: el CSS los invierte).
- Portada: «Tu día» (`TuDia.tsx`: medios arcos; los anillos de Apple no se pueden imitar para otros datos, según sus normas), `Anillos.tsx` (solo iPhone: `Salud.anillos` devuelve valores y el dibujo oficial en PNG), `Latido.tsx` (vatios por latido). Señales (`forma.ts`): lo normal se mide con la mediana; `racha` avisa con 6 días seguidos y el plan mete descanso; `deuda` (sueño que falta) informa sin recortar. También sale si WHOOP marca 90 min o más de deuda (`s.deu`). `suave`: amanece peor (recuperación 15 puntos bajo lo suyo y pulso o variabilidad fuera de su margen) tras un día de poco esfuerzo y sin bici; pide calma, no cuenta en el Índice y, si la frescura baja de −10, no descarta la bici. La API de WHOOP no da los minutos de estrés. El consejo de la portada lleva debajo «Para hoy» o, de 21:00 a 3:00, «Esta noche» (`src/lib/hoy.ts`): con plan de pico manda el plan ya recortado (`hoyPlan`); sin él, una parte de su día normal en bici según el nivel; el rango de esfuerzo sale de sus 8 días más parecidos. La hora de acostarse sale de lo que necesita según WHOOP, su eficiencia y su hora de levantarse (fin de semana aparte; con evento al día siguiente, 2 h 30 min antes de la salida). Las salidas sin vatios usan el pulso si hay 5 con vatios y pulso de las que aprender. Prueba: `pruebas/web/dia.py`.
- Plan sin días marcados como libres: reserva un descanso semanal (el día que menos rueda) y reparte su carga.
- Nota de cada salida (`Nota.tsx`, `Salida.nota`: esfuerzo 1-10 y piernas): se pone solo en la página de la salida (Juanra no la quiere en la portada, 29-12-2026) y viaja con la ficha a la cuenta. Dos veces piernas pesadas en 4 días es señal del cuerpo; con 8 notas se dice si una salida costó más de lo habitual para su carga (`costo`).
- El plan se ajusta al evento: `metaDe` (horas del evento y salida más larga de 6 semanas) hace crecer la salida larga hasta el 80 % del evento (máx. 4 h 30 y el 45 % de la carga de la semana) sin subir la carga semanal. `exige`/`Exigencia.tsx` compara horas, subida y puerto más largo. Con ≥12 m/km de subida se pide subir en largas y calidad.
- El plan se comprueba: `margen` (±1,28 desviaciones, con el vaivén de sus semanas; solo recoge la variación de carga, no enfermedad ni error del modelo) y `cumplido` (rehace el plan de cada uno de los 7 días anteriores, mínimo 3; con 7 compara lo previsto con lo real).
- Pulso de la última noche (`PulsoNoche.tsx`, debajo de los arcos de «Tu día»): solo en la app, de Apple Salud (`Salud.pulso`); la API de WHOOP no da el pulso continuo (comprobado el 29-12-2026). Mediana cada 10 minutos, huecos sin rellenar, un solo aparato. Sin probar en un iPhone de verdad hasta la subida de enero.
- «En tu recorrido» (`core/lugares.ts`): también gasolineras, cafeterías y bares (nodos y edificios, `out center`), a menos de 120/80 m; de bares y de cafeterías, los 3 más cercanos cada 2 km. «Avituallamiento» es solo el oficial (lo pidió Juanra): del mapa se añaden como `bar` (Bar-Cafetería), `gasolinera` o `fuente`, y los cuatro cuentan para rellenar bidones (`conAgua`). Al buscar sitios, `retipar` corrige los que se pusieron mal. La franja de comer y beber dice siempre si hacen falta sales (desde 1 h 15 min o 27 °C).
- `PulsoReposo.tsx`: pulso en reposo de WHOOP noche a noche (30 días, con su media), debajo de los arcos, también en la web. En el iPhone convive con la curva del Apple Watch: Juanra duerme con los dos y quiere conservar las dos.
- Frescura cruzada con WHOOP (`cuerpoDias` y `cruce` en `forma42.ts`): el número de frescura NO se toca (es el modelo habitual y comparable); debajo va «Tu cuerpo» (VFC, pulso en reposo y sueño frente a sus 30 noches) y una frase que junta los dos. El plan ya los junta con `forma()`.
- Orden de la portada (Juanra, 29-12-2026): primero el consejo («Ve con calma»…), luego «Cómo estás hoy» (antes «Tu día», `TuDia.tsx`): arcos, las cifras de WHOOP que no se repiten en ellos (`Cifras`) y los gráficos del pulso; después el sueño («Tu última noche») y Healthspan, y luego «Tu pico de forma».
- La variabilidad del pulso va siempre en su propia casilla, la primera de las cifras de «Cómo estás hoy»: Juanra la quiere a la vista.
- Todo «Cómo estás hoy» va en medios arcos (`Arcos.tsx`), porque Juanra lo pidió. Lo que se acumula se llena; lo que mide el cuerpo de noche no: franja habitual y punto (`franja`).
- Norte del proyecto (Juanra, 29-12-2026): que Tudons sea la app de ciclismo más potente que exista.
- «A cuántos vatios ir» (`Ritmo.tsx`, `src/lib/ritmo.ts`): física por tramos de 100 m, con la resistencia al aire despejada de sus 12 salidas largas con vatios (`aprender`; el error se mide dejando fuera cada una). **Manda lo ya hecho** (vatios medios de sus salidas igual de largas, y su mejor vez en ese recorrido, `edicion`) y solo sin eso la tabla por FTP. Dice si el tiempo objetivo es posible y, si no, propone otro; nunca cambia el objetivo solo. `ftpCorto` avisa si el FTP del perfil no cuadra con lo que ha sostenido. Prueba: `pruebas/web/ritmo.py`.
- Lista de puntos del evento: velocidad media acumulada desde la salida hasta cada punto (`media` en `Detalle.tsx`), la prevista o, si ya se ha hecho, la real con paradas. En el móvil va debajo de la hora.
- Tiempo desde la salida (lo pidió Juanra, 29-12-2026): manda en el eje del perfil, en las marcas de beber y comer y en los avisos al pasar por un punto (`Paso.llevas`), porque es lo que se ve en el ciclocomputador. La hora va debajo, en gris. A la familia, en el chat, se le sigue diciendo la hora.
- Los sitios del mapa llevan su localidad (`sitio` y, si quedan fuera, `aKm`; función `localidad` en `core/lugares.ts`): la de su dirección o la más cercana. «Buscar sitios» se la pone a los que ya estaban sin ella. Al mover un punto a mano, se quita.
- En la página de la salida, la intensidad va en un medio arco («De tu FTP», tope 120 %, el corte es su mediana de 90 días).
- Avisos en ruta por voz (`src/lib/voz.ts`, plugin `TudonsVoz`, `UIBackgroundModes: audio`): Juanra no lee bien el Edge ni el Watch y lleva el iPhone en el bolsillo. Frases mínimas; el aviso escrito lleva solo la diferencia en grande y, debajo, el sitio. Beber, comer y rellenar (`recuerda.ts`) van por el tiempo desde la salida (rellenar, 400 m antes), con el mismo plan que enseña el evento. Interruptores en la página del directo (`AvisosRuta.tsx`), por aparato. Solo suenan mientras se comparte en directo. Sin probar en un iPhone de verdad hasta la subida de enero.
- «WHOOP en esta salida»: arcos (`arcosDia.ts`, los mismos que «Cómo estás hoy») y barras para las fases, con la marca de la media de 30 días. Una medida nueva se añade en `arcosDia.ts`.
- Salidas y Eventos se ven en tarjetas o en lista (`Vista.tsx`); cada pantalla recuerda la suya en `localStorage`.
- `ResumenEventos.tsx`: cifras encima de la lista de eventos. Lo hecho sale de la salida emparejada (`buscar`); un evento pasado sin salida no suma.
- **Índice Tudons** (`src/lib/indiceTudons.ts`, `IndiceTudons.tsx`), lo primero de la portada. 0-100 frente a uno mismo, 70 = día habitual. **La receta es un secreto de la casa (lo pidió Juanra): ni pesos ni puntos en textos, documentación o este archivo; en pantalla se dice qué mira, no cuánto pesa.** Sin límites clínicos ni colores de alarma: no diagnostica. Logo: la bola 8 de la marca con la nota dentro; se llena hasta la nota en tres capas (carga naranja, sueño azul, cuerpo blanco) cuyo grosor sale de la nota de cada parte, sin su peso. El número se centra por la altura de las cifras (`y=121.7`), no con `dominant-baseline`, que cada navegador coloca a su manera.
- La receta del índice vive en `ajustes/indice` (base de datos), no en el repo, que es público. Sin ella el índice no sale. Las pruebas usan una inventada. **No escribir la de verdad en código, commits ni textos.**
- Tensión arterial (`tension.ts`, `Tension.tsx`): se apunta a mano (WHOOP no la da por su API) y va en el perfil. Solo se enseña: ni se valora ni cuenta en el índice.
- «A cuántos vatios ir»: se elige Suave, Medio, Fuerte (parte de lo que uno aguanta tantas horas, `ESFUERZO` en `ritmo.ts`) o su objetivo. Con objetivo se empieza por él; sin él, en Medio. Elegir un ritmo no cambia el objetivo ni las horas de paso, salvo que se pulse «Poner … como objetivo».
- Icono (Juanra, 29-12-2026): la bola 8 con los tres colores del índice. Se genera con `python3 scripts/icono.py` (web y App Store). Al cambiarlo, subir el `?v=` de `index.html` y del manifiesto. El círculo va girado un 10 % a la izquierda y arriba para darle volumen (Juanra eligió esta entre cuatro); el número no se deforma y va girado 5° a la derecha, igual en índice, cabecera e icono. La bola va sin borde ni fondo (lo pidió Juanra), salvo en el iPhone: Apple no admite iconos transparentes. La misma bola va en la cabecera (`Marca`), sin degradados finos para que se lea en pequeño.
- Índice: al pasar el ratón por las barras (vuelve al salir) o arrastrar el dedo (se queda) cambia todo lo de arriba. Las alturas están reservadas para que las barras no se muevan debajo del dedo. En el móvil van justo debajo de la bola.
- **Informe** (`src/lib/informe.ts`, `src/pantallas/Informe.tsx`, `/informe` y `/informe/ID`; idea de Juanra, 1-1-2027): índice, totales, hazañas, forma y descanso de un periodo. Ids `2026`, `2027-T1`, `2027-01`. De 2026 solo el año; desde 2027, cada mes (desde su día 2, en marcha), cada trimestre al cerrarse y el año al acabar. Se calcula al abrirlo, sin guardar nada: por eso no hay cifras suyas en el código. La portada enlaza el último cerrado (`destacado`). Donde falta historial se dice desde cuándo hay datos. Inspirado solo en la idea del resumen anual de WHOOP: textos y diseño propios.
- **Noche, Día y Automático** (`src/lib/tema.ts`, `Aspecto.tsx` en Perfil; prueba `pruebas/web/tema.py`). Noche es el de la marca y el de fábrica; se guarda por aparato (`tudons-tema`) y lo pone `index.html` antes de pintar. En `estilos.css` ningún color suelto: siempre una variable con sus dos valores (`:root` y `:root[data-tema=dia]`), salvo la bola y el negro sobre naranja. Letras de color, con `--nar-t`, no `--naranja`. `color-scheme` va siempre con `only` (CSS, meta y `index.html`): sin él, Safari 27.3 oscurece el modo día por su cuenta si el iPhone está en oscuro. Detrás de la hora, en Safari del iPhone: `#velo` (`src/lib/velo.ts`), una capa del documento que sigue al desplazamiento; Safari recorta lo fijo y lo pegajoso a la altura de la cabecera. La `.barra` mide el 75 % para que Safari no rellene esa zona de liso. **Cualquier cambio aquí se prueba antes en el simulador** (rama `franja`), no en el iPhone de Juanra. La cabecera y los atajos son un vidrio con degradado hacia abajo, como la app de Claude; el menú de abajo, vidrio claro al 68 % (final de `estilos.css`). Los botones de `Dialogo` responden en `touchend`, no en `click`: en Safari del iPhone, con un campo enfocado, el primer toque quita el teclado, el diálogo se mueve y el clic se pierde (31-12-2026). La web se pone al día sola (`src/lib/alDia.ts`): al volver a la pestaña compara el nombre del `index-*.js` publicado con el suyo y recarga, salvo que se esté escribiendo, haya un diálogo o en formularios, directo y seguir. Estirar hacia abajo actualiza (`Estirar.tsx`, `refrescar` en `cambios.ts`): solo en la app, porque Safari ya lo trae. Las sombras dentro de un SVG van con `filter: url(#sv|sf|sp|sb)` (definidos en `index.html`): Safari no pinta `drop-shadow()` en piezas de un SVG. El mapa usa `useDia`. De día la bola del índice lleva sombra de apoyo, y arcos y barras, una sombra suave: Juanra descartó el relieve y las tarjetas.
- **La nota de una salida nunca se pierde al sincronizar** (`cuenta.ts`, `pruebas/notas.test.ts`): si un dispositivo importa la salida de Garmin después de que se pusiera la nota en otro, su ficha es más nueva pero sin nota; se recoge la de la cuenta, y quien la tenga la repone. Fallo visto el 30-12-2026.
