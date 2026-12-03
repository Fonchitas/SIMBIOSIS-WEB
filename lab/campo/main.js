// Aviso: el Lab necesita servirse por http (Live Server o GitHub Pages).
// Abierto con doble clic (file://) el navegador no deja leer los píxeles del cuadro ni analizar el audio.
if(location.protocol==='file:'){
  window.addEventListener('DOMContentLoaded',()=>{
    const w=document.createElement('div');w.className='file-warning';
    w.textContent='Abre el proyecto con Live Server (VS Code) o desde GitHub Pages: con doble clic el Lab no puede leer el cuadro ni la música.';
    document.body.appendChild(w);
  });
}
(function(){
'use strict';

// ═══════════════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════════════
const state = {
  mode: 'painting',         // 'painting' | 'ecosystem'
  transitionT: 0,
  targetTransitionT: 0,
  particleSize: 4.0,
  windIntensity: 0.2,
  depthScale: 1.5,
  audioReact: 0.9,
  tempoRate: 1.0,
  mouse: new THREE.Vector2(),
  mouseWorld: new THREE.Vector3(),
  time: 0,
  count: 0,
  loaded: false,
  fps: 0, fpsTime: 0, fpsFrames: 0,

  // ── Multi-band audio state (all pre-smoothed) ──
  // Sub-bass  ~0-120 Hz  : body rumble
  subBass: 0,
  // Bass      ~120-500 Hz: groove drive
  bass: 0,
  // Low-mid   ~500-2k Hz : presence
  lowMid: 0,
  // High-mid  ~2k-8k Hz  : the purple 4.7-8.9kHz band from spectrogram
  highMid: 0,
  // Presence  ~8k-17k Hz : the tall purple spikes visible in spectrogram
  presence: 0,
  // Air       ~17k+ Hz   : shimmer
  air: 0,
  // Derived
  energy: 0,         // overall smooth energy
  spikeRaw: 0,       // raw spike detect on highMid+presence
  spike: 0,          // smoothed spike 0..1
  beat: 0,           // beat pulse
  beatRaw: 0,        // instant beat
  // Separate smoothed values for painting vs ecosystem feel
  paintingReact: 0,  // drives vertical shimmer / Z-depth breathing
  ecoReact: 0,       // drives horizontal sway / expansion
  // Percussion detection — new for Margaritas track
  kick: 0,           // bass drum transient 0..1, fast decay
  snare: 0,          // snare/hi-hat transient 0..1
  perc: 0,           // combined smooth percussion energy
  percRaw: 0,        // raw percussion onset
};

// ═══════════════════════════════════════════════════════════════
//  RENDERER
// ═══════════════════════════════════════════════════════════════
const container = document.getElementById('canvas-container');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
const isMobile = /Mobi|Android/i.test(navigator.userAgent) || window.innerWidth < 768;
renderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x001b2c, 1);
container.appendChild(renderer.domElement);

// iOS can kill the WebGL context under memory pressure — restore automatically
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  console.warn('WebGL context lost — will restore');
}, false);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  console.warn('WebGL context restored — rebuilding');
  if(state.loaded) {
    const img = new Image();
    img.onload = () => buildParticleSystem(img);
    img.src = renderer.domElement.dataset.imgSrc || '';
  }
}, false);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x001b2c, 0.006);

// ── SUNSET GRADIENT BACKGROUND ──
// Fullscreen quad at far plane — behind all particles
const bgMesh = (() => {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 vUV;
      void main() { vUV = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUV;
      void main() {
        vec3 bottom = vec3(0.000, 0.000, 0.002); // negro puro
        vec3 top    = vec3(0.005, 0.012, 0.030); // azul noche barely visible
        gl_FragColor = vec4(mix(bottom, top, pow(vUV.y, 0.6)), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
})();
scene.add(bgMesh);

// ── CANVAS MODE BACKGROUND GRADIENT ──
const canvasBgMesh = (() => {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 vUV;
      void main() { vUV = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUV;
      void main() {
        gl_FragColor = vec4(0.941, 0.918, 0.847, 1.0); // pure linen #f0ead8
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  return mesh;
})();
scene.add(canvasBgMesh);
const camera = new THREE.PerspectiveCamera(52, window.innerWidth/window.innerHeight, 0.1, 1000);
camera.position.set(0, 4, 58);
camera.lookAt(0, 2, 0);

// ═══════════════════════════════════════════════════════════════
//  ORBIT CONTROLS
// ═══════════════════════════════════════════════════════════════
const orbitControls = (() => {
  // en pantallas verticales la cámara empieza más lejos para que se vea el cuadro entero
  const R0=76/Math.min(1,(window.innerWidth/window.innerHeight)*1.4);
  let drag=false,lx=0,ly=0,phi=1.52,theta=0.0,radius=R0,tPhi=1.52,tTheta=0.0,tRadius=R0;
  const el = renderer.domElement;
  el.addEventListener('mousedown',e=>{drag=true;lx=e.clientX;ly=e.clientY;});
  window.addEventListener('mouseup',()=>{drag=false;});
  window.addEventListener('mousemove',e=>{
    if(!drag)return;
    tTheta-=(e.clientX-lx)*0.005;
    tPhi=Math.max(0.2,Math.min(Math.PI*0.8,tPhi+(e.clientY-ly)*0.005));
    lx=e.clientX;ly=e.clientY;
  });
  el.addEventListener('wheel',e=>{tRadius=Math.max(18,Math.min(220,tRadius+e.deltaY*0.07));},{passive:true});
  let ld=0,ltx=0,lty=0;
  el.addEventListener('touchstart',e=>{
    if(e.touches.length===1){ltx=e.touches[0].clientX;lty=e.touches[0].clientY;}
    if(e.touches.length===2){ld=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);}
    e.preventDefault();
  },{passive:false});
  el.addEventListener('touchmove',e=>{
    e.preventDefault(); // prevents browser pinch-zoom
    if(e.touches.length===1){
      tTheta-=(e.touches[0].clientX-ltx)*0.006;
      tPhi=Math.max(0.2,Math.min(Math.PI*0.8,tPhi+(e.touches[0].clientY-lty)*0.006));
      ltx=e.touches[0].clientX;lty=e.touches[0].clientY;
    }
    if(e.touches.length===2){
      const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
      tRadius=Math.max(18,Math.min(220,tRadius-(d-ld)*0.18));ld=d;
    }
  },{passive:false});
  return {
    update(){
      phi+=(tPhi-phi)*0.055;theta+=(tTheta-theta)*0.055;radius+=(tRadius-radius)*0.055;
      camera.position.set(radius*Math.sin(phi)*Math.sin(theta),radius*Math.cos(phi)+2,radius*Math.sin(phi)*Math.cos(theta));
      camera.lookAt(0,2,0);
    }
  };
})();

// el cursor aparta las partículas solo con ratón; en pantallas táctiles y antes
// de mover el ratón se queda lejos, para que no abra un hueco en el centro
state.mouseWorld.set(9999,9999,0);
window.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  state.mouse.set((e.clientX/window.innerWidth)*2-1,-(e.clientY/window.innerHeight)*2+1);
  state.mouseWorld.set(state.mouse.x*55,state.mouse.y*40,0);
});
document.addEventListener('mouseleave',()=>state.mouseWorld.set(9999,9999,0));

// ═══════════════════════════════════════════════════════════════
//  AUDIO ENGINE — multi-band, tuned to spectrogram
// ═══════════════════════════════════════════════════════════════
let audioCtx=null,analyser=null,freqData=null,audioElement=null;
let isPlaying=false;

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = isMobile ? 1024 : 2048;
  analyser.smoothingTimeConstant = 0.55; // menos inercia: la envolvente ya suaviza
  freqData = new Uint8Array(analyser.frequencyBinCount);

  audioElement = new Audio('../../assets/audio/campo-lab.mp3');
  audioElement.loop = true;
  audioElement.crossOrigin = 'anonymous';
  audioElement.playbackRate = state.tempoRate;

  const src = audioCtx.createMediaElementSource(audioElement);
  src.connect(analyser);
  analyser.connect(audioCtx.destination);
}

// Reacción al audio: ver ../audio-react.js
let reactor = null, lastAudioT = 0;
function updateAudioAnalysis() {
  if (!analyser) return;
  if (!reactor) { reactor = SimbiosisAudio.create(analyser); freqData = reactor.freq; }
  const now = performance.now() / 1000;
  const dt = lastAudioT ? Math.min(0.1, Math.max(0.001, now - lastAudioT)) : 1 / 60;
  lastAudioT = now;
  Object.assign(state, reactor.update(dt, state.audioReact, isPlaying));
  updateVizBars(dt);
  updateSpikeFeedback();
}

// Barras del reproductor: suben rápido y bajan suave
const vizSmooth = new Float32Array(16).fill(0);
function updateVizBars(dt) {
  const bars = document.querySelectorAll('.viz-bar');
  const n = freqData ? freqData.length : 0;
  bars.forEach((bar, i) => {
    const bin = Math.floor(Math.pow(i / bars.length, 1.6) * n * 0.85);
    const raw = isPlaying && freqData ? (freqData[bin] || 0) / 255 : 0;
    const tau = raw > vizSmooth[i] ? 0.04 : 0.22;
    vizSmooth[i] += (raw - vizSmooth[i]) * (1 - Math.exp(-dt / tau));
    bar.style.height = Math.max(2, vizSmooth[i] * 18) + 'px';
    bar.style.opacity = (0.25 + vizSmooth[i] * 0.75).toFixed(3);
  });
}

// Luz de fondo que acompaña a los agudos: continua y muy suave, sin destellos
let lastFlashA = '';
function updateSpikeFeedback() {
  const flash = document.getElementById('spike-flash');
  if (!flash) return;
  const a = (state.spike * 0.03).toFixed(3);
  if (a !== lastFlashA) { flash.style.background = `rgba(93,232,74,${a})`; lastFlashA = a; }
}

document.getElementById('play-btn').addEventListener('click', async () => {
  if (!audioCtx) initAudio();
  // iOS requires awaiting resume() before play() — otherwise AudioContext stays suspended
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  if (isPlaying) {
    audioElement.pause(); isPlaying = false;
    document.getElementById('play-icon').innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1L11 6L2 11Z"/></svg>';
  } else {
    try {
      await audioElement.play();
      isPlaying = true;
      document.getElementById('play-icon').innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1" width="2.6" height="10"/><rect x="7.4" y="1" width="2.6" height="10"/></svg>';
    } catch(e) {
      console.warn('Audio play failed:', e);
    }
  }
});

document.getElementById('tempo-slider').addEventListener('input', e => {
  state.tempoRate = parseFloat(e.target.value);
  document.getElementById('tempo-display').textContent = state.tempoRate.toFixed(1) + '×';
  if (audioElement) audioElement.playbackRate = state.tempoRate;
});

// ═══════════════════════════════════════════════════════════════
//  ZONE CLASSIFICATION
// ═══════════════════════════════════════════════════════════════
function classifyZone(r, g, b, ix, iy, gW, gH) {
  const bright    = (r+g+b)/3;
  const relY      = iy/gH, relX = ix/gW;
  const greenness = g - r*0.6 - b*0.4;
  const redness   = r - g*0.6 - b*0.3;
  if (bright<0.15 && relY>0.7) return 3;
  if (greenness>0.06 && g>0.35) return 0;
  if (bright>0.70 && greenness>0.0) return 1;
  const fig = relX>0.28 && relX<0.82 && relY>0.35 && relY<1.0;
  if (fig && (redness>0.05 || (bright>0.55 && greenness<0.04))) return 2;
  if (fig && bright>0.3) return 2;
  return 0;
}

// ═══════════════════════════════════════════════════════════════
//  HUMAN SILHOUETTE
// ═══════════════════════════════════════════════════════════════
function humanSilhouettePos(rfx, rfy, ppx, ppy, rng) {
  const base = 0.78;
  const bx = ppx * base, by = ppy * base + 1.5;
  let ox=0, oy=0, oz=0, sc=0.6;
  if (rfy < 0.14) {
    const a=rng*Math.PI*2, r=0.8+rng*1.2;
    ox=Math.cos(a)*r; oy=Math.sin(a)*r*0.9; oz=(0.5-Math.abs(ox)*0.1)*2.5; sc=0.5;
  } else if (rfy < 0.26) {
    const side=rfx<0.5?-1:1, sw=Math.abs(rfx-0.5)*2;
    ox=side*sw*3.5*(rfy-0.14)/0.12; oy=(rng-0.5)*0.8; oz=1.5-sw*0.5; sc=0.5;
  } else if (rfy < 0.56) {
    const wt=(rfy-0.26)/0.3, hw=2.8-wt*0.8, side=rfx<0.5?-1:1;
    ox=side*hw*Math.abs(rfx-0.5)*2; oy=(rng-0.5)*0.6; oz=2.0-wt*0.8; sc=0.4;
  } else if (rfy < 0.68) {
    const side=rfx<0.5?-1:1;
    ox=side*3.8*Math.abs(rfx-0.5)*2; oy=(rng-0.5)*0.5; oz=1.2; sc=0.5;
  } else {
    const st=(rfy-0.68)/0.32, sw=5.5+st*4.0, side=rfx<0.5?-1:1, flow=2.5*st;
    ox=side*sw*Math.abs(rfx-0.5)*2-flow; oy=-st*2.5+(rng-0.5)*1.5; oz=st*1.5+(rng-0.5); sc=0.8+st*0.8;
  }
  return { x:bx+ox+(rng*2-1)*sc*0.6, y:by+oy+(rng*1.3-0.65)*sc*0.5, z:oz+(rng-0.5)*sc*0.8 };
}

// ═══════════════════════════════════════════════════════════════
//  VERTEX SHADER
//  TWO DISTINCT REACTIONS:
//  PAINTING mode  → vertical breathing, Z-depth shimmer, luminosity burst on spike
//  ECOSYSTEM mode → horizontal wind sway, radial expansion on beat, chaotic turbulence
// ═══════════════════════════════════════════════════════════════
const vertexShader = `
attribute vec3  aColor;
attribute vec3  aPaintPos;
attribute vec3  aMeadowPos;
attribute float aBright;
attribute float aPhase;
attribute float aNoise;
attribute float aZone;

uniform float uTime;
uniform float uT;
uniform float uWind;
uniform float uSize;
uniform float uDepth;
uniform vec3  uMouse;
uniform float uDPR;
uniform float uTempo;

uniform float uSubBass;
uniform float uBass;
uniform float uLowMid;
uniform float uHighMid;
uniform float uPresence;
uniform float uAir;
uniform float uEnergy;
uniform float uSpike;
uniform float uBeat;
uniform float uKick;    // bass drum transient
uniform float uSnare;   // snare/cymbal transient
uniform float uPerc;    // combined smooth percussion
uniform float uPaintReact;
uniform float uEcoReact;
uniform float uAudioActive; // 0=silent (idle), 1=playing

uniform float uCanvasMode;
varying vec3  vColor;
varying float vAlpha;
varying float vZone;
varying float vSpike;
varying float vPaintMode; // 1=painting, 0=ecosystem (for frag brightness boost)

vec3 h3(vec3 p){
  p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));
  return -1.0+2.0*fract(sin(p)*43758.5453);
}
float vn(vec3 p){
  vec3 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);
  return mix(
    mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),
        mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
    mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),
        mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),
    u.z);
}

// Gentle flow: slow overlapping sines, feels organic
float gentleFlow(float x, float y, float phase, float spd){
  float t = uTime * spd;
  return sin(t*0.42 + x*0.06 + phase)        * 0.55
       + sin(t*0.27 + y*0.05 + phase*1.3)    * 0.35
       + sin(t*0.71 + x*0.10 + phase*0.6)    * 0.15;
}

// Circular wave from a point — used for ecosystem beat rings
float ring(vec2 pos, vec2 center, float radius, float width){
  float d = length(pos - center);
  return 1.0 - smoothstep(0.0, width, abs(d - radius));
}

void main(){
  float eT = uT<0.5 ? 4.0*uT*uT*uT : 1.0-pow(-2.0*uT+2.0,3.0)/2.0;
  float iT = 1.0 - eT; // painting weight

  float windScale=1.0, cohesion=0.0;
  if      (aZone<0.5) { windScale=1.0;  cohesion=0.05; }
  else if (aZone<1.5) { windScale=0.28; cohesion=0.0;  }
  else if (aZone<2.5) { windScale=0.06; cohesion=0.80; }
  else                { windScale=0.45; cohesion=0.05; }

  float nc = 1.0 - cohesion;

  // ══════════════════════════════════════════════════════
  //  PAINTING MODE — particles stay near their image positions
  //  Motion is a gentle microflow: the image BREATHES and RIPPLES
  //  Never moves particles far enough to lose the image shape
  // ══════════════════════════════════════════════════════
  vec3 pPos = aPaintPos;

  // 1) Micro XY flow — very small displacements, image stays legible
  //    Driven by lowMid (guitar/piano) → melody makes the image shimmer
  float flowAmp = 0.8 + uPaintReact * 2.5;   // subtle but audible
  float fx = gentleFlow(aPaintPos.x, aPaintPos.y, aPhase,      uTempo) * flowAmp * nc;
  float fy = gentleFlow(aPaintPos.y, aPaintPos.x, aPhase+1.57, uTempo) * flowAmp * nc * 0.6;
  pPos.x += fx * 0.55;  // max ~1.4 units — stays in position
  pPos.y += fy * 0.40;

  // 2) Soft Z breathing — depth pulse with the music, very gentle
  //    Uses noise so different zones breathe at different depths
  float noiseZ   = vn(vec3(aPaintPos.xy * 0.018 + aNoise, uTime * 0.04));
  float zBreath  = noiseZ * 2.5 * uDepth * nc;
  float zAudio   = uPaintReact * 3.0 * nc; // audio pushes depth
  pPos.z += zBreath + zAudio * 0.4;

  // 3) Beat ripple — small circular wave spreading from center of painting
  //    Travels outward, amplitude tiny (0.6 units max) — gives a pulse feel
  float distCenter = length(aPaintPos.xy) / 28.0; // 0=center, 1=edge
  float beatRipple  = uBeat * 0.7 * ring(aPaintPos.xy, vec2(0.0), distCenter*28.0 - uTime*uTempo*8.0, 12.0);
  pPos.x += beatRipple * (aPaintPos.x / 28.0) * nc;
  pPos.y += beatRipple * (aPaintPos.y / 28.0) * nc;

  // 4) Spike: smooth sine-based vibrato instead of noise jitter — feels organic
  //    Multiple overlapping sine waves create a shimmering vibration, not a stutter
  float spikeVibratoAmp = uSpike * 0.75 * nc;
  float vx = sin(uTime * 1.36  + aPhase * 2.1 + aPaintPos.x * 0.12) * spikeVibratoAmp
           + sin(uTime * 2.13  + aPhase * 1.3 + aPaintPos.y * 0.09) * spikeVibratoAmp * 0.5;
  float vy = sin(uTime * 1.72  + aPhase * 1.7 + aPaintPos.y * 0.11) * spikeVibratoAmp * 0.55
           + sin(uTime * 2.49 + aPhase * 0.8 + aPaintPos.x * 0.07) * spikeVibratoAmp * 0.3;
  pPos.x += vx;
  pPos.y += vy;

  // 5) KICK DRUM — sharp Z push toward viewer, instant and punchy
  //    Like the kick drum physically hits the canvas
  float kickZ = uKick * 2.2 * nc * (0.4 + aBright * 0.6);
  pPos.z += kickZ;
  // Kick also creates a tiny radial push from center (canvas vibrates from impact)
  float kickRadial = uKick * 0.8 * nc;
  pPos.x += (aPaintPos.x / 30.0) * kickRadial;
  pPos.y += (aPaintPos.y / 30.0) * kickRadial;

  // 6) SNARE / CYMBAL — smooth horizontal shimmer wave across the painting
  //    Uses lower frequency sine so it ripples like water, not stutter
  float snareShimmer = uSnare * 0.7 * nc;
  float snx = sin(uTime * 1.87 + aPaintPos.x * 0.18 + aPhase * 2.5) * snareShimmer
            + sin(uTime * 1.17 + aPaintPos.y * 0.14 + aPhase * 1.2) * snareShimmer * 0.4;
  pPos.x += snx;
  // Snare lifts bright particles with a smooth wave
  pPos.y += uSnare * 0.45 * nc * aBright * sin(uTime * 2.42 + aPhase * 2.0);

  // ══════════════════════════════════════════════════════
  //  ECOSYSTEM MODE — campo de hierba coherente
  //  La fase viene de la POSICIÓN, no de aPhase aleatorio.
  //  Partículas vecinas → fases parecidas → se mueven juntas.
  //  Piensa en un campo de trigo que ondea con el viento.
  // ══════════════════════════════════════════════════════
  vec3 mPos = aMeadowPos;

  float t = uTime * uTempo;

  // ── AUDIO GATE ──
  float aGate = mix(0.018, 1.0, uAudioActive);

  // ── VARIACIÓN PER-PARTÍCULA MUY SUTIL ──
  // Solo para romper la uniformidad perfecta — no domina el movimiento
  float microVar = aNoise * 0.18; // pequeñísima variación de amplitud

  // ── 1) RÁFAGA DE VIENTO — ola viajera que cruza el campo ──
  // El desfase es mPos.x * k → la ola viaja en dirección +X
  // Partículas en la misma columna X se doblan juntas, como hierba real
  float windSpeed  = 0.38 * uTempo;
  float gustPhase  = t * windSpeed - mPos.x * 0.055 - mPos.z * 0.022;
  float gust       = sin(gustPhase) * 0.65
                   + sin(gustPhase * 0.47 + 1.8) * 0.28
                   + sin(gustPhase * 1.71 + 0.9) * 0.09; // armónico suave
  float windAmp    = uWind * windScale * (0.55 + uEcoReact * 1.2) * (1.0 + microVar);
  mPos.x += gust * windAmp * 4.0 * nc * aGate;
  // Las puntas de la hierba se elevan al doblarse
  mPos.y += abs(gust) * windAmp * 0.8 * nc * aGate;

  // ── 2) ONDULACIÓN SECUNDARIA — frecuencia espacial más alta ──
  // Segunda ola más rápida y corta, viaja en diagonal: sensación de brisa irregular
  float wave2Phase = t * windSpeed * 0.6 - mPos.x * 0.09 + mPos.z * 0.05;
  float wave2      = sin(wave2Phase) * 0.5 + sin(wave2Phase * 1.4 + 2.1) * 0.3;
  mPos.z += wave2 * windAmp * 2.2 * nc * aGate;
  mPos.x += wave2 * windAmp * 0.8 * nc * aGate;

  // ── 3) RESPUESTA AL AUDIO — amplifica las olas con la música ──
  // lowMid (piano/guitarra) intensifica la ráfaga principal
  // Bass hace que el campo se agite más en Y (hierba que vibra con los graves)
  float audioWind = uLowMid * 3.5 + uBass * 1.8 + uEnergy * 1.2;
  float audioGustPhase = t * windSpeed * 1.1 - mPos.x * 0.068 - mPos.z * 0.031;
  float audioGust = sin(audioGustPhase + aPhase * 0.12) * 0.7  // aPhase solo micro-offset
                  + sin(audioGustPhase * 0.61 + 2.3) * 0.3;
  mPos.x += audioGust * audioWind * 1.8 * nc * aGate;
  mPos.y += abs(audioGust) * audioWind * 0.5 * nc * aGate;

  // ── 4) RESPIRO LENTO — el campo entero inhala y exhala con el bajo ──
  // Fase espacial: sin(mPos.x * k) → parches del campo respiran en momentos distintos
  float breathPhase = t * 0.22 - mPos.x * 0.038 - mPos.z * 0.028;
  float breath = sin(breathPhase) * (0.4 + uBass * 1.2 + uEnergy * 0.6);
  mPos.y += breath * 1.4 * nc * aGate;
  mPos.x += breath * 0.4 * nc * aGate;

  // ── 5) PROFUNDIDAD ESPACIAL — uDepth controla el abombamiento del campo en Z ──
  // Sin audio: ola estática de profundidad que hace el campo menos plano
  // Con audio: se amplifica con la energía → el campo se vuelve más tridimensional
  float depthWave = sin(mPos.x * 0.042 + mPos.z * 0.035 + t * 0.14) * 0.6
                  + sin(mPos.x * 0.019 - mPos.z * 0.051 + t * 0.09) * 0.4;
  float depthAmp  = uDepth * (3.5 + uEnergy * 4.0 + uBass * 2.5) * aGate
                  + uDepth * 1.8; // siempre algo de profundidad, incluso sin música
  mPos.z += depthWave * depthAmp * nc;

  // ── 6) BEAT — el campo vibra como cuando alguien da un golpe en el suelo ──
  // Ola radial desde el centro, coherente espacialmente
  float beatDist = length(mPos.xz) * 0.04;
  float beatWave = sin(beatDist - t * 1.8) * uBeat * 2.5 * nc * aGate;
  mPos.y += beatWave * (0.5 + aBright * 0.5);
  mPos.x += (mPos.x / (length(mPos.xz) + 0.1)) * beatWave * 0.6;
  mPos.z += (mPos.z / (length(mPos.xz) + 0.1)) * beatWave * 0.6;

  // ── 7) MICRO-TURBULENCIA — rompe la perfección matemática ──
  // Amplitud muy baja para no destruir la coherencia del campo
  float turbPhase = vn(vec3(mPos.xz * 0.012, t * 0.025));
  mPos.y += turbPhase * 0.9 * uWind * nc * aGate;
  mPos.x += vn(vec3(mPos.xz * 0.009 + 4.2, t * 0.020)) * 0.6 * uWind * nc * aGate;

  // ── 8) SPIKE — destello de viento fuerte ──
  float spikeGust = sin(t * windSpeed * 2.0 - mPos.x * 0.08 + 1.4);
  mPos.x += spikeGust * uSpike * 2.5 * nc * aGate;
  mPos.y += abs(spikeGust) * uSpike * 1.0 * nc * aGate;

  // ── 9) POLLEN — flota independiente, casi sin gravedad ──
  if (aZone>0.5 && aZone<1.5) {
    // Fase posicional para que grupos de polen vuelen juntos
    float pollenPhase = t * 0.22 + mPos.x * 0.04 + mPos.z * 0.03;
    mPos.y  += sin(pollenPhase) * 3.2 * aGate + t * 0.004 * uWind;
    mPos.y   = mod(mPos.y + 75.0, 95.0) - 75.0;
    mPos.x  += cos(pollenPhase * 0.7 + 1.1) * 2.2 * uWind * aGate;
    mPos.y  += uAir * 5.5 * sin(t * 1.4 + mPos.x * 0.05) * aGate;
  }

  // ── 10) SHADOW ──
  if (aZone>2.5) {
    mPos.x += vn(vec3(mPos.xy * 0.011, t * 0.04)) * 4.0 * uWind * aGate;
    mPos.y += sin(t * 0.10 + mPos.x * 0.03) * 1.0 * uWind * aGate;
    mPos.z += uSubBass * 2.5 * aGate;
  }

  // ── BLEND ──
  vec3 pos = mix(pPos, mPos, eT);

  // Mouse repulsion
  vec3 toM = pos - uMouse;
  float md  = length(toM.xy);
  float rep = smoothstep(12.0,0.0,md)*(aZone<2.5?4.5:1.5)*(1.0-cohesion*0.88);
  pos.xy += normalize(toM.xy+0.001)*rep;
  pos.z  += rep*1.1;

  vec4 mvp = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvp;

  // ── POINT SIZE ──
  float d  = max(-mvp.z, 0.1);
  // In painting mode: size breathes gently with audio (not too big — image legibility)
  float paintSizeBoost = 1.0 + uPaintReact * 0.35 * iT + uKick * 0.25 * iT * nc;
  float ecoSizeBoost   = 1.0 + uBass * 0.5 * eT + uSpike * 0.45 * nc + uKick * 0.55 * nc * eT;
  float sz = uSize * uDPR * mix(paintSizeBoost, ecoSizeBoost, eT);
  if (aZone>0.5&&aZone<1.5) sz *= 1.3;
  if (aZone>1.5&&aZone<2.5) sz *= 0.88; // figure: slightly smaller, crisper
  // sobre lienzo claro el punto crece un poco para que no asome el fondo entre partículas
  sz *= mix(mix(1.0, 1.2, iT), 1.0, uCanvasMode);
  gl_PointSize = clamp(sz * 52.0 / d, 0.5, 18.0);

  // ── COLOR ──
  // El color es el del píxel del cuadro. El audio solo sube o baja un poco
  // la luminosidad (multiplicando), nunca suma blanco ni cambia el tono.
  vec3 col = aColor;
  float mAudio = uPaintReact * iT;
  float lift = mAudio * 0.10
             + uSpike * (0.05 * iT + 0.10 * eT) * nc
             + uKick  * (0.04 * iT + 0.10 * eT) * nc
             + uSnare * 0.05 * eT * nc
             + uBass  * 0.08 * eT;
  col *= 1.0 + lift;
  // viento en el ecosistema: el verde respira, sin aclararse
  float ws = (vn(vec3(pos.xy*0.013,t*0.07))*0.5+0.5)*eT;
  if (aZone < 1.5) col *= mix(vec3(1.0), vec3(0.92, 1.06, 0.94), ws * 0.5);
  col = min(col, vec3(1.0));

  vColor = col;
  vSpike = uSpike;
  vPaintMode = iT; // pass painting weight to fragment

  // ── ALPHA ──
  // Figure zone: higher base alpha so browns/reds are visible
  float baseAlpha = (aZone>1.5&&aZone<2.5) ? 0.96 : 0.90;
  float breathe   = sin(uTime*uTempo*0.35+aPhase)*0.08 + baseAlpha;
  // In painting mode: spike boosts brightness (alpha) but gently
  float spikeAlpha = 1.0 + uSpike * 0.5 * iT * nc;
  float dfade = smoothstep(-125.0,-8.0,mvp.z);
  // Figure edges: soft but less extreme than before
  float fedge = (aZone>1.5&&aZone<2.5)
    ? (0.75 + 0.25*vn(vec3(aPaintPos.xy*0.028+aNoise, uTime*0.03)))
    : 1.0;
  vAlpha = breathe * dfade * fedge * spikeAlpha;
  vZone  = aZone;
}
`;

const fragmentShader = `
varying vec3  vColor;
varying float vAlpha;
varying float vZone;
varying float vSpike;
varying float vPaintMode;
uniform float uCanvasMode; // 0=dark/space, 1=canvas/light

void main(){
  vec2  uv = gl_PointCoord*2.0-1.0;
  float r2 = dot(uv,uv);
  if(r2>1.0) discard;

  float core = 1.0-smoothstep(0.0, 0.32, r2);
  float halo = 1.0-smoothstep(0.0, 1.0,  r2);

  // Canvas mode: tighter, more opaque particles — no halo glow needed on light bg
  float a = mix(core*0.92 + halo*0.14, core*1.0 + halo*0.08, uCanvasMode);
  if(vZone>0.5&&vZone<1.5) a = mix(core*0.80+halo*0.20, core*0.90+halo*0.10, uCanvasMode);
  if(vZone>1.5&&vZone<2.5) a = mix(core*0.98+halo*0.12, core*1.0 +halo*0.06, uCanvasMode);

  // En oscuro un leve brillo en el centro del punto; en lienzo el color tal cual
  vec3 col = vColor * mix(1.0 + core*0.10, 1.0, uCanvasMode);
  // sobre lienzo: mismo tamaño y forma de punto que antes; solo cambia el color,
  // un poco más saturado y apenas más oscuro para que el lino no lo aclare
  // en lienzo el punto conserva su tamaño, pero su centro opaco es algo más ancho
  float coreC = 1.0 - smoothstep(0.30, 0.62, r2);
  float finalAlpha = mix(clamp(a * vAlpha * 1.15, 0.0, 1.0), clamp(coreC * vAlpha * 1.4, 0.0, 1.0), uCanvasMode);
  float lumC = dot(col, vec3(0.299, 0.587, 0.114));
  // entre punto y punto asoma el lino del fondo y aclara la mezcla: se compensa
  // restando esa parte de lino, así el conjunto se ve con el color del cuadro
  vec3 linen = vec3(0.941, 0.918, 0.847);
  vec3 comp = clamp((mix(vec3(lumC), col, 1.1) - linen * 0.18) / 0.82, 0.0, 1.0);
  col = mix(col, comp, uCanvasMode);
  gl_FragColor = vec4(col, finalAlpha);
}
`;

// ═══════════════════════════════════════════════════════════════
//  BUILD PARTICLE SYSTEM
// ═══════════════════════════════════════════════════════════════
let particleMesh=null, uniforms=null;

function buildParticleSystem(img) {
  const MAX = isMobile ? 90000 : 220000;
  let gW=img.width, gH=img.height;
  if(gW*gH>MAX){const s=Math.sqrt(MAX/(gW*gH));gW=Math.floor(gW*s);gH=Math.floor(gH*s);}

  const srcC=document.createElement('canvas'); srcC.width=img.width; srcC.height=img.height;
  srcC.getContext('2d').drawImage(img,0,0);
  const dstC=document.createElement('canvas'); dstC.width=gW; dstC.height=gH;
  dstC.getContext('2d').drawImage(srcC,0,0,gW,gH);
  const px=dstC.getContext('2d').getImageData(0,0,gW,gH);

  const count=gW*gH; state.count=count;

  const positions=new Float32Array(count*3), colors=new Float32Array(count*3);
  const paintPos=new Float32Array(count*3),  meadowPos=new Float32Array(count*3);
  const brights=new Float32Array(count),     phases=new Float32Array(count);
  const noises=new Float32Array(count),      zonesArr=new Float32Array(count);

  const aspect=gW/gH, sX=58*aspect, sY=58;

  // Figure bbox
  let fMinX=gW,fMaxX=0,fMinY=gH,fMaxY=0;
  for(let i=0;i<count;i++){
    const ix=i%gW,iy=Math.floor(i/gW);
    const r=px.data[i*4]/255,g=px.data[i*4+1]/255,b=px.data[i*4+2]/255;
    if(classifyZone(r,g,b,ix,iy,gW,gH)===2){
      if(ix<fMinX)fMinX=ix; if(ix>fMaxX)fMaxX=ix;
      if(iy<fMinY)fMinY=iy; if(iy>fMaxY)fMaxY=iy;
    }
  }
  const fBW=Math.max(fMaxX-fMinX,1), fBH=Math.max(fMaxY-fMinY,1);

  for(let i=0;i<count;i++){
    const ix=i%gW, iy=Math.floor(i/gW);
    const r=px.data[i*4]/255, g=px.data[i*4+1]/255, b=px.data[i*4+2]/255;
    const bright=(r+g+b)/3, zone=classifyZone(r,g,b,ix,iy,gW,gH);
    brights[i]=bright; zonesArr[i]=zone;
    colors[i*3]=r; colors[i*3+1]=g; colors[i*3+2]=b;

    const ppx=(ix/gW-0.5)*sX, ppy=-(iy/gH-0.5)*sY;
    paintPos[i*3]=ppx; paintPos[i*3+1]=ppy; paintPos[i*3+2]=0;
    positions[i*3]=ppx; positions[i*3+1]=ppy; positions[i*3+2]=0;

    const relX=ix/gW, relY=iy/gH, rng=Math.random();
    let mx,my,mz;

    if(zone===0){
      mx=(relX-0.5)*sX*3.2+(Math.random()-0.5)*18;
      my=-32+relY*10+(Math.random()-0.5)*5;
      mz=(relY-0.5)*72+(Math.random()-0.5)*28;
    } else if(zone===1){
      mx=(relX-0.5)*sX*2.5+(Math.random()-0.5)*22;
      my=-8+bright*30+Math.random()*20;
      mz=(Math.random()-0.5)*58;
    } else if(zone===2){
      const rfx=(ix-fMinX)/fBW, rfy=(iy-fMinY)/fBH;
      const sil=humanSilhouettePos(rfx,rfy,ppx,ppy,rng);
      mx=sil.x; my=sil.y; mz=sil.z;
    } else {
      mx=(relX-0.5)*sX*1.8+(Math.random()-0.5)*12;
      my=-30+(Math.random()-0.5)*6;
      mz=(relY-0.5)*28+(Math.random()-0.5)*18;
    }

    meadowPos[i*3]=mx; meadowPos[i*3+1]=my; meadowPos[i*3+2]=mz;
    phases[i]=Math.random()*Math.PI*2;
    noises[i]=Math.random()*100;
  }

  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',  new THREE.BufferAttribute(positions,3));
  geo.setAttribute('aColor',    new THREE.BufferAttribute(colors,3));
  geo.setAttribute('aPaintPos', new THREE.BufferAttribute(paintPos,3));
  geo.setAttribute('aMeadowPos',new THREE.BufferAttribute(meadowPos,3));
  geo.setAttribute('aBright',   new THREE.BufferAttribute(brights,1));
  geo.setAttribute('aPhase',    new THREE.BufferAttribute(phases,1));
  geo.setAttribute('aNoise',    new THREE.BufferAttribute(noises,1));
  geo.setAttribute('aZone',     new THREE.BufferAttribute(zonesArr,1));

  uniforms = {
    uTime:      {value:0}, uT:       {value:0},
    uWind:      {value:state.windIntensity}, uSize:  {value:state.particleSize},
    uDepth:     {value:state.depthScale},    uMouse: {value:state.mouseWorld},
    uDPR:       {value:Math.min(window.devicePixelRatio,2)},
    uTempo:     {value:state.tempoRate},
    uSubBass:   {value:0}, uBass:     {value:0},
    uLowMid:    {value:0}, uHighMid:  {value:0},
    uPresence:  {value:0}, uAir:      {value:0},
    uEnergy:    {value:0}, uSpike:    {value:0},
    uBeat:      {value:0},
    uKick:      {value:0}, uSnare:    {value:0}, uPerc: {value:0},
    uPaintReact:{value:0}, uEcoReact: {value:0},
    uAudioActive:{value:0},
    uCanvasMode: {value:0},
  };

  const mat=new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent:true, depthWrite:false,
    blending:THREE.NormalBlending,
  });

  if(particleMesh){scene.remove(particleMesh);particleMesh.geometry.dispose();particleMesh.material.dispose();}
  particleMesh=new THREE.Points(geo,mat);
  scene.add(particleMesh);
}

// ═══════════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════════
function init(){
  const img=new Image();
  img.onload=()=>{
    buildParticleSystem(img);
    state.loaded=true;
    document.getElementById('hud').classList.add('visible');
    // Start camera close and frontal — image fills screen immediately
    camera.position.set(0, 2, 74);
    camera.lookAt(0, 2, 0);
  };
  img.onerror=()=>console.error('Error cargando imagen desde ImageKit — revisa la URL o conexión.');
img.src='../../assets/img/campo-lab.png';
}
document.getElementById('enter-btn').addEventListener('click',()=>{
  document.getElementById('intro').classList.add('hidden');
  init();
  // Start in canvas mode
  setTimeout(() => {
    document.getElementById('canvas-mode-btn').click();
  }, 100);
});

// ═══════════════════════════════════════════════════════════════
//  UI
// ═══════════════════════════════════════════════════════════════
document.getElementById('btn-painting').addEventListener('click',()=>{
  if(!state.loaded)return;
  state.targetTransitionT=0;
  document.getElementById('btn-painting').classList.add('active');
  document.getElementById('btn-meadow').classList.remove('active');
  document.getElementById('mode-label').textContent='pintura';
  document.getElementById('mode-dot').className='painting';
  var mh=document.getElementById('music-hint');if(mh)mh.classList.remove('vis');
});
document.getElementById('btn-meadow').addEventListener('click',()=>{
  if(!state.loaded)return;
  state.targetTransitionT=1;
  document.getElementById('btn-meadow').classList.add('active');
  document.getElementById('btn-painting').classList.remove('active');
  document.getElementById('mode-label').textContent='ecosistema';
  document.getElementById('mode-dot').className='ecosystem';
  var mh=document.getElementById('music-hint');if(mh)mh.classList.add('vis');
});
document.getElementById('size-slider').addEventListener('input',e=>{state.particleSize=parseFloat(e.target.value);if(uniforms)uniforms.uSize.value=state.particleSize;});
document.getElementById('wind-slider').addEventListener('input',e=>{state.windIntensity=parseFloat(e.target.value);if(uniforms)uniforms.uWind.value=state.windIntensity;});
document.getElementById('depth-slider').addEventListener('input',e=>{state.depthScale=parseFloat(e.target.value);if(uniforms)uniforms.uDepth.value=state.depthScale;});
document.getElementById('audio-react-slider').addEventListener('input',e=>{state.audioReact=parseFloat(e.target.value);});
document.getElementById('tempo-slider').addEventListener('input',e=>{
  state.tempoRate=parseFloat(e.target.value);
  document.getElementById('tempo-display').textContent=state.tempoRate.toFixed(1)+'×';
  if(audioElement)audioElement.playbackRate=state.tempoRate;
});
// ── CANVAS MODE TOGGLE ──
let canvasMode = false;
const BG_DARK   = 0x001b2c;
const BG_CANVAS = 0xf0ead8;

document.getElementById('canvas-mode-btn').addEventListener('click', () => {
  canvasMode = !canvasMode;
  const bg = canvasMode ? BG_CANVAS : BG_DARK;

  renderer.setClearColor(canvasMode ? 0xf0ead8 : BG_DARK, 1);
  scene.fog.color.setHex(canvasMode ? BG_CANVAS : BG_DARK);
  scene.fog.density = canvasMode ? 0.011 : 0.006;
  bgMesh.visible = !canvasMode;
  canvasBgMesh.visible = canvasMode;
  document.body.classList.toggle('canvas-mode', canvasMode);

  if (uniforms) uniforms.uCanvasMode.value = canvasMode ? 1.0 : 0.0;

  if (particleMesh) {
    particleMesh.material.blending   = THREE.NormalBlending;
    particleMesh.material.needsUpdate = true;
  }

  const btn = document.getElementById('canvas-mode-btn');
  const lbl = btn.querySelector('.canvas-label');
  btn.classList.toggle('active', canvasMode);
  lbl.textContent = canvasMode ? 'Espacio' : 'Lienzo';
});

// ── SNAPSHOT ──
document.getElementById('snapshot-btn').addEventListener('click', () => {
  // Render one final clean frame
  renderer.render(scene, camera);

  // Get canvas data
  const canvas = renderer.domElement;
  const dataURL = canvas.toDataURL('image/png');

  // Flash animation
  const flashEl = document.getElementById('capture-flash');
  flashEl.classList.remove('fade');
  flashEl.classList.add('flash');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      flashEl.classList.remove('flash');
      flashEl.classList.add('fade');
      setTimeout(() => flashEl.classList.remove('fade'), 600);
    });
  });

  // Download
  const a = document.createElement('a');
  const timestamp = new Date().toISOString().slice(0,19).replace(/[:T]/g, '-');
  a.download = `simbiosis-rosa-${timestamp}.png`;
  a.href = dataURL;
  a.click();
});
document.getElementById('settings-toggle').addEventListener('click', () => {
  const tr = document.getElementById('hud-tr');
  const btn = document.getElementById('settings-toggle');
  tr.classList.toggle('open');
  btn.classList.toggle('open');
  btn.setAttribute('aria-expanded', tr.classList.contains('open'));
});

window.addEventListener('resize',()=>{
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
  if(uniforms)uniforms.uDPR.value=isMobile ? 1 : Math.min(window.devicePixelRatio,2);
});

// ═══════════════════════════════════════════════════════════════
//  RENDER LOOP
// ═══════════════════════════════════════════════════════════════
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=clock.getDelta(); state.time+=dt;

  state.fpsFrames++; state.fpsTime+=dt;
  if(state.fpsTime>0.6){
    state.fps=Math.round(state.fpsFrames/state.fpsTime);
    state.fpsFrames=0; state.fpsTime=0;
    if(state.loaded) document.getElementById('stats').textContent=`${state.count.toLocaleString()} partículas · ${state.fps} fps`;
  }

  orbitControls.update();
  if(analyser) { try { updateAudioAnalysis(); } catch(e) { /* audio analysis error — keep rendering */ } } // también en pausa, para que todo se asiente suave

  if(state.loaded && uniforms){
    state.transitionT+=(state.targetTransitionT-state.transitionT)*0.011;
    uniforms.uTime.value       = state.time;
    uniforms.uT.value          = state.transitionT;
    uniforms.uMouse.value.copy(state.mouseWorld);
    uniforms.uTempo.value      = state.tempoRate;
    uniforms.uSubBass.value    = state.subBass;
    uniforms.uBass.value       = state.bass;
    uniforms.uLowMid.value     = state.lowMid;
    uniforms.uHighMid.value    = state.highMid;
    uniforms.uPresence.value   = state.presence;
    uniforms.uAir.value        = state.air;
    uniforms.uEnergy.value     = state.energy;
    uniforms.uSpike.value      = state.spike;
    uniforms.uBeat.value       = state.beat;
    uniforms.uKick.value       = state.kick;
    uniforms.uSnare.value      = state.snare;
    uniforms.uPerc.value       = state.perc;
    uniforms.uPaintReact.value = state.paintingReact;
    uniforms.uEcoReact.value   = state.ecoReact;
    // Smooth fade in/out: 0 when silent, 1 when playing
    state.audioActive = (state.audioActive || 0);
    const audioTarget = isPlaying ? 1.0 : 0.0;
    state.audioActive += (audioTarget - state.audioActive) * 0.025;
    uniforms.uAudioActive.value = state.audioActive;
  }

  renderer.render(scene,camera);
}
animate();

})();
