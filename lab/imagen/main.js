// Aviso: el Lab necesita servirse por http (Live Server o GitHub Pages).
// Abierto con doble clic (file://) el navegador no deja leer los píxeles del cuadro ni analizar el audio.
if(location.protocol==='file:'){
  window.addEventListener('DOMContentLoaded',()=>{
    const w=document.createElement('div');w.className='file-warning';
    w.textContent='Abre el proyecto con Live Server (VS Code) o desde GitHub Pages: con doble clic el Lab no puede leer el cuadro ni la música.';
    document.body.appendChild(w);
  });
}
// ── Renderer ──
const wrap = document.getElementById('three-wrap');
const renderer = new THREE.WebGLRenderer({antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.setClearColor(0x000000,1);
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55,window.innerWidth/window.innerHeight,0.01,500);
camera.position.set(0,0,3.8);

// ── Params ──
let pSize=2.2, disp=0.25, rotSpd=0.18;
document.getElementById('s-size').addEventListener('input',e=>{pSize=+e.target.value;if(pts)pts.material.size=pSize*0.015;});
document.getElementById('s-disp').addEventListener('input',e=>{disp=+e.target.value;});
document.getElementById('s-rot').addEventListener('input',e=>{rotSpd=+e.target.value;});

// ── Orbit — low sensitivity, smooth inertia ──
let drag=false, lx=0, ly=0;
let vx=0, vy=0, rx=0, ry=0;
let targetZoom=3.8, currentZoom=3.8;
const DRAG_SENS = 0.0008;  // very low sensitivity
const DAMP = 0.90;         // high damping — stops quickly

renderer.domElement.addEventListener('mousedown',e=>{drag=true;lx=e.clientX;ly=e.clientY;vx=0;vy=0;});
window.addEventListener('mouseup',()=>{drag=false;});
window.addEventListener('mousemove',e=>{
  if(!drag)return;
  const dx=e.clientX-lx, dy=e.clientY-ly;
  // Only accumulate velocity, don't add jitter from tiny movements
  if(Math.abs(dx)>1||Math.abs(dy)>1){
    vy+=dx*DRAG_SENS;
    vx+=dy*DRAG_SENS;
    lx=e.clientX;ly=e.clientY;
  }
});
renderer.domElement.addEventListener('wheel',e=>{
  e.preventDefault();
  targetZoom=Math.max(1.0,Math.min(9,targetZoom+e.deltaY*0.004));
},{passive:false});

// Touch
let t0=null;
renderer.domElement.addEventListener('touchstart',e=>{
  if(e.touches.length===1){drag=true;t0={x:e.touches[0].clientX,y:e.touches[0].clientY};vx=0;vy=0;}
},{passive:true});
renderer.domElement.addEventListener('touchend',()=>{drag=false;});
renderer.domElement.addEventListener('touchmove',e=>{
  if(!drag||!t0||e.touches.length!==1)return;
  const dx=e.touches[0].clientX-t0.x, dy=e.touches[0].clientY-t0.y;
  vy+=dx*DRAG_SENS*1.2;
  vx+=dy*DRAG_SENS*1.2;
  t0={x:e.touches[0].clientX,y:e.touches[0].clientY};
},{passive:true});

// ── Particles ──
let pts=null, basePos=null, offPos=null;

function buildSphere(colors){
  const N=colors.length;
  const pos=new Float32Array(N*3);
  const col=new Float32Array(N*3);
  const off=new Float32Array(N*3);

  // Fibonacci sphere — most uniform distribution
  const phi=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<N;i++){
    const y=1-(i/(N-1))*2;
    const r=Math.sqrt(Math.max(0,1-y*y));
    const theta=phi*i;
    pos[i*3]=r*Math.cos(theta);
    pos[i*3+1]=y;
    pos[i*3+2]=r*Math.sin(theta);
    col[i*3]=colors[i].r/255;
    col[i*3+1]=colors[i].g/255;
    col[i*3+2]=colors[i].b/255;
    // Random offset for organic dispersion
    const ox=(Math.random()-.5), oy=(Math.random()-.5), oz=(Math.random()-.5);
    const ol=Math.sqrt(ox*ox+oy*oy+oz*oz)||1;
    off[i*3]=ox/ol; off[i*3+1]=oy/ol; off[i*3+2]=oz/ol;
  }

  basePos=new Float32Array(pos);
  offPos=off;

  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos.slice(),3));
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));

  const mat=new THREE.PointsMaterial({
    size:pSize*0.015,
    vertexColors:true,
    transparent:true,
    opacity:0.88,
    sizeAttenuation:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
  });

  if(pts){scene.remove(pts);pts.geometry.dispose();pts.material.dispose();}
  pts=new THREE.Points(geo,mat);
  scene.add(pts);
}

// ── Color extraction — higher density ──
function extractColors(img){
  const MAX=400;
  const c=document.createElement('canvas');
  const scale=Math.min(MAX/img.width,MAX/img.height);
  c.width=Math.round(img.width*scale);
  c.height=Math.round(img.height*scale);
  const ctx=c.getContext('2d');
  ctx.drawImage(img,0,0,c.width,c.height);
  const d=ctx.getImageData(0,0,c.width,c.height).data;
  const colors=[];
  // Sample every pixel but skip pure transparent
  for(let i=0;i<d.length;i+=4){
    if(d[i+3]<30)continue;
    // Include almost all pixels — let the image speak
    const bright=d[i]+d[i+1]+d[i+2];
    if(bright<6)continue;
    colors.push({r:d[i],g:d[i+1],b:d[i+2]});
  }
  // Cap at 40k particles for performance
  if(colors.length>40000){
    const step=Math.ceil(colors.length/40000);
    return colors.filter((_,i)=>i%step===0);
  }
  return colors;
}

// ── File load ──
const fi=document.getElementById('fi');
const uzone=document.getElementById('uzone');
document.getElementById('cbtn').addEventListener('click',e=>{e.stopPropagation();fi.click();});
uzone.addEventListener('click',()=>fi.click());
fi.addEventListener('change',e=>e.target.files[0]&&loadImg(e.target.files[0]));
uzone.addEventListener('dragover',e=>{e.preventDefault();uzone.classList.add('over');});
uzone.addEventListener('dragleave',()=>uzone.classList.remove('over'));
uzone.addEventListener('drop',e=>{e.preventDefault();uzone.classList.remove('over');e.dataTransfer.files[0]&&loadImg(e.dataTransfer.files[0]);});

function setProgress(pct,txt){
  document.getElementById('lfill').style.width=pct+'%';
  if(txt)document.getElementById('ltxt').textContent=txt;
}

function loadImg(file){
  const load=document.getElementById('loading');
  load.classList.add('vis');
  setProgress(20,'Leyendo imagen…');
  const reader=new FileReader();
  reader.onload=e=>{
    const img=new Image();
    img.onload=()=>{
      setProgress(55,'Extrayendo colores…');
      setTimeout(()=>{
        const colors=extractColors(img);
        setProgress(80,'Construyendo esfera…');
        setTimeout(()=>{
          buildSphere(colors);
          setProgress(100,'');
          setTimeout(()=>{
            load.classList.remove('vis');
            document.getElementById('upload-screen').classList.add('out');
            ['hud-top','hud-bot','ctrl'].forEach(id=>document.getElementById(id).classList.add('vis'));
            // Reset camera
            rx=0;ry=0;vx=0;vy=0;
            targetZoom=3.8;currentZoom=3.8;
            camera.position.set(0,0,3.8);
          },300);
        },120);
      },60);
    };
    img.src=e.target.result;
  };
  reader.readAsDataURL(file);
}

document.getElementById('btn-close').addEventListener('click',()=>{
  try{
    location.href='../../#lab';
  }catch(e){}
});
document.getElementById('btn-reset').addEventListener('click',()=>{
  document.getElementById('upload-screen').classList.remove('out');
  ['hud-top','hud-bot','ctrl'].forEach(id=>document.getElementById(id).classList.remove('vis'));
  fi.value='';
  rx=0;ry=0;vx=0;vy=0;
});

// CTA — navigate to participa in parent window or open simbiosis
document.getElementById('cta-collab').addEventListener('click',()=>{
  // postMessage to parent (inline iframe) or fallback
  try{
    location.href='../../#participa';
  }catch(e){location.href='../../#participa';}
});

// ── Animate ──
let time=0;
function animate(){
  requestAnimationFrame(animate);
  time+=0.006;

  // Smooth zoom
  currentZoom+=(targetZoom-currentZoom)*0.06;
  camera.position.z=currentZoom;

  // Orbit inertia
  if(!drag){
    vx*=DAMP;
    vy*=DAMP;
    // Auto-rotate only when nearly stopped
    const speed=Math.abs(vx)+Math.abs(vy);
    if(speed<0.0005){
      ry+=rotSpd*0.002;
    }
  }
  rx+=vx;
  ry+=vy;
  rx=Math.max(-Math.PI*.48,Math.min(Math.PI*.48,rx));

  if(pts){
    pts.rotation.x=rx;
    pts.rotation.y=ry;

    // Organic breathing dispersion
    if(disp>0.01&&basePos&&offPos){
      const pa=pts.geometry.attributes.position.array;
      const N=pa.length/3;
      for(let i=0;i<N;i++){
        const wave=Math.sin(time*1.1+i*0.007)*disp*0.18+disp*0.08;
        pa[i*3]  =basePos[i*3]  +offPos[i*3]  *wave;
        pa[i*3+1]=basePos[i*3+1]+offPos[i*3+1]*wave;
        pa[i*3+2]=basePos[i*3+2]+offPos[i*3+2]*wave;
      }
      pts.geometry.attributes.position.needsUpdate=true;
    }
  }

  renderer.render(scene,camera);
}
animate();

window.addEventListener('resize',()=>{
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
});
