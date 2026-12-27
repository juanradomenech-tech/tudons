/** Todos los textos de la app. Para otro idioma, se copia este archivo y se traduce. */
export const es = {
  local: 'es-ES',
  app: 'Tudons',
  comun: { guardar: 'Guardar', cancelar: 'Cancelar', cerrar: 'Cerrar', volver: 'Mis eventos', deshacer: 'Deshacer', borrar: 'Borrar', editar: 'Editar', duplicar: 'Duplicar' },
  inicio: {
    titulo: 'Mis eventos', crear: 'Crear evento', ejemplo: 'Ejemplo inventado', pasados: 'Ya corridos',
    vacioTitulo: 'Todavía no tienes eventos', vacio: 'Sube el GPX de tu próxima marcha y verás el perfil, los puertos y las horas de paso.',
    ejemplos: 'Ver con recorridos de ejemplo', hoy: 'Es hoy', manana: 'Es mañana', faltan: (n: number) => `Faltan ${n} días`,
    borrado: (n: string) => `Has borrado «${n}».`,
  },
  subida: (m: string) => `${m} m de subida`,
  modalidad: { marcha: 'Marcha', competicion: 'Competición', entrenamiento: 'Entrenamiento' },
  form: {
    crear: 'Crear evento', editar: 'Editar evento', gpx: 'Recorrido', elegir: 'Elegir archivo GPX', cambiar: 'Cambiar GPX',
    ayudaGpx: 'Lo encontrarás en la web del evento, o en Garmin Connect, Strava o Komoot con la opción «Exportar GPX».',
    nombre: 'Nombre', fecha: 'Fecha', salida: 'Hora de salida', zona: 'Zona horaria', modalidad: 'Tipo',
    objetivo: 'Tiempo objetivo (opcional)', horas: 'horas', minutos: 'minutos', ayudaObjetivo: 'Con él calculamos a qué hora pasarás por cada punto.',
    crearBoton: 'Crear evento', guardar: 'Guardar cambios', leyendo: 'Leyendo el recorrido',
    aviso: 'Al cambiar el GPX, los puntos que queden más allá de la nueva meta se quitarán.',
    e: { gpx: 'Elige el archivo GPX del recorrido.', 'no-es-gpx': 'Este archivo no es un GPX válido. Descárgalo otra vez y comprueba que termina en .gpx.', 'sin-recorrido': 'El GPX no contiene un recorrido. Puede que solo tenga puntos sueltos.', nombre: 'Escribe el nombre del evento.', fecha: 'Elige la fecha.', salida: 'Indica la hora de salida.', objetivo: 'Escribe un tiempo entre 10 minutos y 72 horas.', guardar: 'No se ha podido guardar en este dispositivo. Libera espacio y vuelve a intentarlo.' },
  },
  evento: {
    noExiste: 'Este evento ya no existe en este dispositivo.', salida: (h: string) => `Salida a las ${h}`,
    km: 'Distancia', desnivel: 'Desnivel', puertos: 'Puertos', objetivo: 'Objetivo', sinObjetivo: 'Sin definir',
    sinAltitud: 'Este GPX no trae la altitud, así que no se pueden calcular el perfil ni los puertos.',
    perfil: 'Perfil', perfilAyuda: 'Desliza por el perfil para ver cada kilómetro.', perfilLeido: (k: string, a: string, p: string) => `Kilómetro ${k}, ${a} metros, pendiente ${p}`, altitud: (a: string) => `${a} m de altitud`, llano: 'Llano o bajada', mapa: 'Mapa',
    mapaDemo: 'En esta demostración no se muestra el fondo del mapa.', mapaFalla: 'No se ha podido cargar el fondo del mapa. El recorrido sigue siendo correcto.',
    listaPuertos: 'Puertos', sinPuertos: 'No hay puertos: ninguna subida supera 800 m de largo con un 3 % de media.',
    notaPuertos: 'Categoría orientativa, calculada con la longitud y la pendiente.', categoria: (c: string) => (c === 'HC' ? 'Fuera de categoría' : `Categoría ${c}`), sinCategoria: 'Sin categoría',
    puntos: 'Puntos del recorrido', anadir: 'Añadir punto', sinPuntos: 'Añade los avituallamientos, controles y cortes que publica la organización.',
    salidaPunto: 'Salida', metaPunto: 'Meta', paso: 'Paso previsto', corteA: (h: string) => `Corte a las ${h}`, tramo: (a: string, b: string) => `Del km ${a} al ${b}`, detalle: (l: string, m: string, x: string) => `${l} km al ${m}, máxima ${x}`, antes: (t: string) => `${t} de margen`, tarde: (t: string) => `${t} tarde`, dia: (n: number) => `+${n} d`,
    sinPaso: 'Pon un tiempo objetivo para ver las horas de paso.', notaPaso: 'Horas estimadas según la pendiente y tu tiempo objetivo.',
    exportar: 'Descargar GPX para el Garmin', confirmarBorrar: (n: string) => `¿Borrar «${n}»?`, confirmarBorrarTexto: 'Se borrarán el recorrido y sus puntos de este dispositivo.', copia: (n: string) => `${n} (copia)`,
    masAcciones: 'Más acciones',
  },
  punto: {
    nuevo: 'Añadir punto', editar: 'Editar punto', tipo: 'Tipo', nombre: 'Nombre', km: 'Kilómetro', corte: 'Hora de corte (opcional)', corteObligada: 'Hora de corte', quitar: 'Quitar punto',
    tipos: { avituallamiento: 'Avituallamiento', control: 'Control', corte: 'Corte', animar: 'Para animar', otro: 'Otro' },
    e: { km: (m: string) => `Escribe un kilómetro entre 0 y ${m}.`, corte: 'Un corte necesita su hora.' },
  },
  sim: {
    abrir: 'Simular la salida', titulo: 'Salida simulada', nota: 'Datos inventados para ver cómo será el seguimiento en directo.', parar: 'Terminar', pausar: 'Pausar', seguir: 'Seguir', otraVez: 'Repetir',
    marcha: 'En marcha', parado: 'Parado', sinSenal: 'Sin señal', meta: 'Ha llegado', velocidad: 'Velocidad de la simulación',
    ahora: 'Dato de ahora mismo', hace: (t: string) => `Último dato de hace ${t}`, recorrido: 'Recorridos', faltan: 'Faltan', media: 'Media', sube: 'Por subir', proximo: 'Próximo', a: (k: string) => `a ${k} km`,
  },
};
export type Textos = typeof es;
export const t: Textos = es;
