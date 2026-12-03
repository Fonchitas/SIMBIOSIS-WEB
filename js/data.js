// ═══════════════════════════════════════════
//  SIMBIOSIS · Datos de las obras y de los Labs
// ═══════════════════════════════════════════
// ── WORK DATA ──
const WD={
  olas:{
    vid:'assets/video/olas.mp4', poster:'assets/video/olas-poster.jpg', labVid:'assets/video/lab-olas.mp4',
    still:'assets/img/still-olas.jpg',
    slides:[{url:'assets/img/kit-olas.jpg',cap:'SIMBIOSIS Nº1 · Olas · Kit'},{url:'https://ik.imagekit.io/k0qx6odcz/ChatGPT%20Image%20Apr%2029,%202026,%2001_32_17%20AM%20(1).png',cap:'SIMBIOSIS Nº1 · Olas · Noche'},{url:'https://ik.imagekit.io/k0qx6odcz/ChatGPT%20Image%20Apr%2029,%202026,%2002_37_24%20AM.png',cap:'SIMBIOSIS Nº1 — Olas · Día'}],
    img:'assets/img/olas.jpg',zimg:'assets/img/olas-lab.jpg',art:'María Paz Alonso González',tit:'Olas',
    atm:'Técnica mixta sobre lienzo. El movimiento perpetuo de la ola que nunca termina de romper. Azules profundos, espumas blancas.',
    pal:['#1B4F7A','#5BA4CF','#C8E6F5'],
    tags:['Ambient','Contrabajo','54 BPM','90 seg'],
    pt:'SIMBIOSIS Nº1 · Olas',ps:'Ambient · Contrabajo · 54 BPM · Re menor',
    audio:'audio-olas',
    vd:'El visual parte de los tres nodos del isotipo. Las partículas forman una esfera que adquiere físicas de líquido. La ola en tres dimensiones, con la textura de la pintura visible en la geometría.',
    at:'La ola que no termina',
    ab:'María Paz trabaja desde una larga trayectoria personal. Esta obra captura el movimiento perpetuo del mar, la energía que no se puede detener. La técnica mixta le permite trabajar con texturas que imitan la materia del agua sin ser ilustrativas.',
    pm:[{k:'Densidad',v:'Baja'},{k:'Escala',v:'Grande'},{k:'Ritmo',v:'Lento'},{k:'Intensidad',v:'Media'},{k:'Dispersión',v:'Alta'}],
    rf:[{n:'Rhubarb #3',d:'Aphex Twin'},{n:'Promenade',d:'Rime OST'},{n:'On the Nature of Daylight',d:'Max Richter'},{n:'Selected Ambient Works II',d:'Aphex Twin'}],
    nx:'campo',cols:['#1B4F7A','#5BA4CF','#C8E6F5'],
    bio:'Pintora con una larga trayectoria personal. Trabaja con técnica mixta sobre lienzo, con producción activa centrada en el paisaje marino y la naturaleza en movimiento.',
    ig:'https://instagram.com',web:'#'
  },
  campo:{
    vid:'assets/video/campo.mp4', poster:'assets/video/campo-poster.jpg', labVid:'assets/video/lab-campo.mp4',
    still:'assets/img/still-campo.jpg',
    slides:[{url:'assets/img/kit-campo.jpg',cap:'SIMBIOSIS Nº2 · Campo · Kit'},{url:'https://ik.imagekit.io/k0qx6odcz/ChatGPT%20Image%20Apr%2029,%202026,%2002_34_45%20AM.png',cap:'SIMBIOSIS Nº2 · Campo · Noche'},{url:'https://ik.imagekit.io/k0qx6odcz/ChatGPT%20Image%20Apr%2029,%202026,%2002_34_49%20AM.png',cap:'SIMBIOSIS Nº2 — Campo · Día'}],
    img:'assets/img/campo.jpg',zimg:'assets/img/campo.jpg',art:'Rosa Naranjo',tit:'Campo',
    atm:'Óleo y acrílico sobre lienzo. Verde intenso, figura pixelada. Un sueño sobre margaritas, memoria y cuidado.',
    pal:['#027333','#29A63C','#A9F288'],
    tags:['Piano felt','Granular','52 BPM','Emaj7'],
    pt:'SIMBIOSIS Nº2 · Campo',ps:'Piano felt · Granular · 52 BPM · Emaj7',
    audio:'audio-campo',
    vd:'Dos grupos de partículas que se separan: las verdes forman el campo, las de la figura se recomponen pixeladas en el espacio, como si la memoria las construyera.',
    at:'Un sueño sobre margaritas',
    ab:'Rosa parte de un sueño recurrente. El verde acrílico chillón define la atmósfera: vibración y felicidad. La figura pixelada no es nadie concreta: es su madre, su abuela, todas las mujeres que cuidan.',
    pm:[{k:'Densidad',v:'Media'},{k:'Escala',v:'Media'},{k:'Ritmo',v:'Muy lento'},{k:'Intensidad',v:'Alta'},{k:'Dispersión',v:'Media'}],
    rf:[{n:'Hammers',d:'Nils Frahm'},{n:'Near Light',d:'Ólafur Arnalds'},{n:'Heavy Water',d:'Grouper'},{n:'Aqua',d:'Ryuichi Sakamoto'}],
    nx:'olas',cols:['#027333','#29A63C','#A9F288'],
    bio:'Artista plástica emergente que trabaja con técnica combinada de óleo y acrílico. Su práctica parte de la exploración de sueños y memorias como fuentes de imagen.',
    ig:'https://instagram.com',web:'#'
  }
};

// ── Labs ──
// Cada Lab es una página propia dentro de /lab. Para añadir una colaboración nueva:
// crea /lab/<id>/ y añade aquí su entrada; las tarjetas del inicio y de la página Lab se generan solas.
const LABS={
  olas:{
    href:'lab/olas/', num:'Lab 01', tit:'Olas', sub:'María Paz Alonso González',
    desc:'El mar del cuadro se convierte en partículas que se expanden con el contrabajo.',
    vid:'assets/video/lab-olas.mp4', poster:'assets/video/lab-olas-poster.jpg',
    accent:'#4ab8e8', cta:'Entrar al océano'
  },
  campo:{
    href:'lab/campo/', num:'Lab 02', tit:'Campo', sub:'Rosa Naranjo',
    desc:'La hierba del cuadro se mueve con el viento y con el piano.',
    vid:'assets/video/lab-campo.mp4', poster:'assets/video/lab-campo-poster.jpg',
    accent:'#027333', cta:'Entrar al campo'
  },
  imagen:{
    href:'lab/imagen/', num:'Lab 03', tit:'Imagen libre', sub:'Tu propia obra',
    desc:'Sube cualquier imagen y mira qué universo de partículas contiene.',
    vid:null, poster:null, accent:'#ffffff', cta:'Subir imagen'
  }
};
