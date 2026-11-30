# SIMBIOSIS · web

Sistema de identidad y mediación cultural para pintores emergentes.
Proyecto de Alfonso Rodríguez de Rivas · TFG UDIT 2025–2026.

## Cómo abrirla

La web y los Labs leen el color de cada píxel del cuadro y analizan la música en directo.
El navegador solo lo permite si la web se sirve por http, no abriendo el archivo con doble clic.

1. Abre esta carpeta en VS Code.
2. Instala la extensión **Live Server** (VS Code la sugiere al abrir la carpeta).
3. Clic derecho en `index.html` → **Open with Live Server**.

En GitHub Pages funciona igual, sin hacer nada: sube la carpeta tal cual.

## Estructura

```
index.html              La web (inicio, obras, ficha de obra, proyecto, artistas, proceso, Lab, participa)
css/
  fonts.css             ABC Diatype y Diatype Mono
  base.css              Variables, tipografía, botones, navegación, intro, transiciones, menú móvil
  home.css              Hero, concepto, galería, CTA y footer
  work.css              Ficha de obra: reproductor, visual, pack y modales
  pages.css             Proyecto, artistas, proceso y participa
  lab.css               Todo lo del Lab: botón de la navegación, tarjetas, accesos desde las obras
  responsive.css        Tablet y móvil
js/
  data.js               Textos y datos de cada obra (WD) y de cada Lab (LABS)
  router.js             Navegación entre páginas y direcciones (#lab, #obras, #obra/olas…)
  lab.js                Genera las tarjetas del Lab y sus enlaces
  intro.js              Animación de entrada (se salta si llegas con una dirección)
  cursor.js             Cursor de nodo
  home.js               Isotipo que respira y diagrama del concepto
  detail.js             Ficha de obra: reproductor, visual, rasca, pack e invitación al Lab
  forms.js              Cola de espera y formulario de participa
  menu.js               Menú móvil
lab/
  lab-system.css        Capa común de los tres Labs: tipografías y controles del sistema SIMBIOSIS
  audio-react.js        Cómo reaccionan las partículas a la música (Olas y Campo). Los tiempos de ataque
                        y relajación de cada valor están en create() y en la tabla REL, para ajustarlos a mano
  olas/                 Lab de Olas (index.html, style.css, main.js)
  campo/                Lab de Campo
  imagen/               Lab de imagen libre
assets/
  fonts/  img/  audio/  Tipografías, cuadros y música (antes iban metidos en el HTML)
  video/                Spots de cada obra a su calidad original (olas.mp4, campo.mp4),
                        previews del Lab recortados sin interfaz (lab-olas.mp4, lab-campo.mp4) y sus pósters
```

## Direcciones

Cada sección tiene su propia dirección, así que se puede enlazar directamente (por ejemplo desde un QR):

| Dirección | Abre |
| --- | --- |
| `/#lab` | La página del Lab con las tres experiencias |
| `/lab/olas/` | El Lab de Olas directamente |
| `/lab/campo/` | El Lab de Campo directamente |
| `/lab/imagen/` | El Lab de imagen libre |
| `/#obras` | Las obras |
| `/#obra/olas` · `/#obra/campo` | La ficha de cada obra |
| `/#proyecto` · `/#artistas` · `/#proceso` · `/#participa` | El resto de páginas |

## Añadir una colaboración nueva

1. Duplica `lab/olas/` como `lab/<nombre>/` y cambia la imagen y el audio en su `main.js` e `index.html`.
2. Añade la obra en `WD` y el Lab en `LABS`, los dos en `js/data.js`.
3. Añade `<nombre>` a los `data-labcards="…"` de `index.html`. Las tarjetas se generan solas.

## Dependencias externas

- three.js r128 (CDN de cdnjs) en los Labs.
- Fotos del pack alojadas en ImageKit.

## Nota sobre GitHub

Los spots pesan unos 70 MB cada uno. GitHub acepta archivos de hasta 100 MB, pero avisa a partir de 50 MB.
Si algún día pesan más, súbelos con Git LFS o a un servicio de vídeo y cambia la ruta en `js/data.js`.

## Motion de Proyecto y Proceso

- `js/pmotion.js`: los dos motions. Proceso usa partículas con el color real de cada cuadro; Proyecto usa nodos y conexiones del sistema de identidad.
- `js/pm-paintings.js`: colores muestreados de `assets/img/olas.jpg` y `assets/img/campo.jpg` (una celda por partícula). Si se añade una obra nueva, hay que muestrearla igual y añadir sus palabras y su paleta en `WORK` dentro de `pmotion.js`.
