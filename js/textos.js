// TODOS los textos de la web. Para traducirla (p. ej. al catalán), cambia
// IDIOMA a 'ca' y traduce lo que va entre comillas a la derecha de los dos puntos.
// No cambies los nombres de la izquierda.
export const IDIOMA = 'es';

export const T = {
  titulo: 'NanoKid en 3D',
  tituloRA: 'NanoKid en realidad aumentada',
  tituloQR: 'QR de la realidad aumentada',
  nombre: 'NanoKid',
  lema: 'Una molécula con forma de persona',

  ficha: 'Ficha',
  fichaFormula: 'Fórmula',
  fichaAltura: 'Altura',
  fichaAlturaValor: 'unos 2 nm',
  fichaAutores: 'Autores',
  fichaAutoresValor: 'James Tour y Stephanie Chanteau',
  fichaLugar: 'Lugar y año',
  fichaLugarValor: 'Universidad Rice, 2003',

  leyenda: 'Colores',
  leyendaC: 'Carbono',
  leyendaH: 'Hidrógeno',
  leyendaO: 'Oxígeno',
  leyendaAro: 'Anillo aromático',
  leyendaTriple: 'Triple enlace',

  ayuda: 'Toca una etiqueta para saber qué es cada parte.',
  cerrar: 'Cerrar',

  girar: 'Girar',
  pausar: 'Pausar',
  frontal: 'Vista frontal',
  ocultarFlechas: 'Ocultar flechas',
  mostrarFlechas: 'Mostrar flechas',
  espacioLleno: 'Espacio lleno',
  bolasVarillas: 'Bolas y varillas',
  presentar: 'Modo presentación',
  salir: 'Salir',
  anterior: 'Anterior',
  siguiente: 'Siguiente',
  teclas: 'Usa las teclas ← y →. Para salir, Esc.',
  verRA: 'Realidad aumentada',
  verTarjeta: 'Tarjeta para imprimir',
  verQR: 'Código QR',
  volver: 'Volver al visor 3D',
  cargando: 'Cargando…',
  errorCarga: 'No se ha podido cargar la molécula. Comprueba la conexión y recarga la página.',
  errorWebGL: 'Este navegador no puede mostrar gráficos 3D. Prueba con Edge, Chrome o Safari actualizados.',
  lienzo: 'Modelo 3D de la molécula NanoKid',

  // Las ocho partes, de arriba abajo
  partes: {
    cabeza: {
      nombre: 'Cabeza', quimica: '1,3-dioxolano',
      texto: 'Es un anillo de 1,3-dioxolano: cinco átomos, tres carbonos y dos oxígenos. Son los dos únicos oxígenos de toda la molécula.',
    },
    manos: {
      nombre: 'Manos', quimica: 'terc-butilo, –C(CH₃)₃',
      texto: 'Son grupos terc-butilo: un carbono central unido a otros tres carbonos, cada uno con tres hidrógenos. Ocupan mucho espacio, por eso parecen puños.',
    },
    brazos: {
      nombre: 'Brazos', quimica: 'triple enlace C≡C',
      texto: 'Cada brazo tiene un triple enlace C≡C. Es rígido y lineal (180°), así que el brazo no se puede doblar por ahí.',
    },
    torso: {
      nombre: 'Torso', quimica: 'anillo de benceno',
      texto: 'Es un anillo de benceno: seis carbonos en un hexágono plano que comparten electrones. De él salen la cabeza, los brazos y la cintura.',
    },
    cintura: {
      nombre: 'Cintura', quimica: 'alquino, C≡C',
      texto: 'Un triple enlace C≡C (alquino) une los dos anillos de benceno. Mantiene el cuerpo recto, como una columna vertebral.',
    },
    cadera: {
      nombre: 'Cadera', quimica: 'anillo de benceno',
      texto: 'Es el segundo anillo de benceno. Las dos piernas salen de él en posiciones alternas, y por eso quedan abiertas.',
    },
    piernas: {
      nombre: 'Piernas', quimica: 'triple enlace C≡C',
      texto: 'Cada pierna empieza con un triple enlace C≡C, rígido y recto igual que el de los brazos.',
    },
    pies: {
      nombre: 'Pies', quimica: 'propilo, –CH₂CH₂CH₃',
      texto: 'Son cadenas de propilo, de tres carbonos. Sus enlaces sencillos sí pueden girar, así que es la parte más flexible.',
    },
  },

  // Realidad aumentada
  raIntro: 'Pon la tarjeta NanoKid sobre la mesa, con buena luz. Abre la cámara y enfócala entera.',
  abrirCamara: 'Abrir cámara',
  abriendo: 'Abriendo la cámara…',
  enfoca: 'Enfoca la tarjeta',
  reintentar: 'Volver a intentar',
  enMesa: 'Tarjeta en la mesa',
  enPared: 'Tarjeta en la pared',
  raPrivacidad: 'La imagen de la cámara no sale del teléfono.',
  errPermiso: 'No hay permiso para usar la cámara. En iPhone, toca el menú de página en la barra de direcciones, entra en los ajustes del sitio web y pon Cámara en «Permitir». Después recarga la página.',
  errSinCamara: 'No se ha encontrado ninguna cámara en este dispositivo.',
  errOcupada: 'Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.',
  errHttps: 'La cámara solo funciona en páginas seguras (https://). Abre la dirección publicada en Safari, no el archivo.',
  errOtro: 'No se ha podido iniciar la realidad aumentada. Recarga la página e inténtalo otra vez.',

  // Página del QR
  qrIntro: 'Escanéalo con la cámara del iPhone para abrir la realidad aumentada.',
  qrDireccion: 'Dirección a la que lleva',
  qrAvisoLocal: 'Esta dirección solo sirve en este ordenador. Abre esta página desde la web publicada, o escribe aquí la dirección publicada, antes de imprimir.',
  qrMal: 'Escribe una dirección completa que empiece por https://',
  qrImprimir: 'Imprimir',
  qrDescargar: 'Descargar imagen',
  qrAlt: 'Código QR con la dirección de la página de realidad aumentada',
};
