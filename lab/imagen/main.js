// ═══════════════════════════════════════════
//  SIMBIOSIS Lab · Imagen libre
// ═══════════════════════════════════════════
// Una prueba base que funciona con cualquier imagen: cada píxel se convierte en
// una partícula con su color exacto. La imagen puede ser lienzo plano, relieve
// (la luz de cada punto lo acerca o lo aleja) o esfera, y las partículas viajan
// de una forma a otra. Al pasar el cursor o el dedo se apartan como con un
// pincel y vuelven a su sitio. Abajo aparece su paleta: los colores
// predominantes, igual que en la identidad adaptativa de SIMBIOSIS.
// Todo ocurre en el navegador: la imagen no se sube a ningún servidor.

if(location.protocol==='file:'){
  window.addEventListener('DOMContentLoaded',()=>{
    const w=document.createElement('div');w.className='file-warning';
    w.textContent='Abre el proyecto con Live Server (VS Code) o desde GitHub Pages: con doble clic el Lab no puede leer la imagen.';
    document.body.appendChild(w);
  });
}

const isMobile=/Mobi|Android/i.test(navigator.userAgent)||window.innerWidth<768;
const MAXP=isMobile?32000:70000;

// ── Escena ──
const wrap=document.getElementById('three-wrap');
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.setClearColor(0x050505,1);
wrap.appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(45,window.innerWidth/window.innerHeight,0.01,100);
const baseZ=()=>{const a=window.innerWidth/window.innerHeight;return a<1?3.6/Math.max(a,.45)*.74:3.1;};
camera.position.set(0,0,baseZ());

// ── Shader ──
const VS=`
attribute vec3 aColor;
attribute vec2 aUV;
attribute float aLum;
attribute vec3 aRnd;
uniform float uTime,uSize,uDPR,uDepth,uDisp,uBrush,uAspect;
uniform float uWFlat,uWRelief,uWSphere,uFlow;
uniform vec2 uPtr; uniform float uPtrOn, uScreenAspect;
varying vec3 vColor; varying float vA;
void main(){
  vec2 p=(aUV-.5)*vec2(uAspect,1.)*2.;
  // tres formas de la misma imagen
  vec3 flatP=vec3(p,0.);
  vec3 relief=vec3(p,(aLum-.5)*.9*uDepth);
  float lon=(aUV.x-.5)*6.2831853, lat=(aUV.y-.5)*3.1415926;
  vec3 sph=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon))*(1.05+(aLum-.5)*.18*uDepth);
  vec3 pos=flatP*uWFlat+relief*uWRelief+sph*uWSphere;
  // en el viaje entre formas cada partícula sale un poco de su camino
  pos+=(aRnd-.5)*uFlow*.9;
  // respiración y dispersión
  float t=uTime;
  pos+=(aRnd-.5)*uDisp*(.35+.25*sin(t*.8+aRnd.x*6.28));
  pos.z+=sin(p.x*2.4+t*.6)*cos(p.y*2.1-t*.5)*.03*(1.-uWSphere);
  vec4 mv=modelViewMatrix*vec4(pos,1.);
  // pincel: en pantalla, las partículas cercanas al cursor se apartan
  vec4 cl=projectionMatrix*mv; vec2 ndc=cl.xy/cl.w;
  vec2 d=(ndc-uPtr)*vec2(uScreenAspect,1.);
  float dist=length(d);
  float k=uPtrOn*uBrush*exp(-dist*dist*16.);
  // empuje suave hacia fuera y hacia delante, como pasar la mano por el lienzo
  mv.xy+=normalize(d+1e-5)*k*.02*(-mv.z*.35)*(.6+aRnd.x*.8);
  mv.xy+=vec2(-d.y,d.x)*k*.06;
  mv.z+=k*(.18+aRnd.y*.3);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(uSize*uDPR*(3.2/-mv.z)*(1.+k*.6),1.,28.);
  vColor=aColor*(1.+k*.25);
  vA=1.;
}`;
const FS=`
varying vec3 vColor; varying float vA;
void main(){
  vec2 c=gl_PointCoord-.5; float r=length(c)*2.;
  if(r>1.)discard;
  float a=1.-smoothstep(.55,1.,r);
  gl_FragColor=vec4(vColor,a*vA);
}`;

let pts=null, uni=null, imgAspect=1;
const state={mode:0,w:[1,0,0],tw:[1,0,0],flow:0,lastSwitch:-9};
const P={size:1.2,depth:1,disp:.2,brush:1};

function build(img){
  const W0=img.naturalWidth||img.width, H0=img.naturalHeight||img.height;
  imgAspect=W0/H0;
  let gW=Math.round(Math.sqrt(MAXP*imgAspect)), gH=Math.round(MAXP/gW);
  const c=document.createElement('canvas'); c.width=gW; c.height=gH;
  const g=c.getContext('2d'); g.drawImage(img,0,0,gW,gH);
  const d=g.getImageData(0,0,gW,gH).data;
  const N=gW*gH;
  const pos=new Float32Array(N*3), col=new Float32Array(N*3), uv=new Float32Array(N*2), lum=new Float32Array(N), rnd=new Float32Array(N*3);
  for(let y=0;y<gH;y++)for(let x=0;x<gW;x++){
    const i=y*gW+x, o=i*4;
    const r=d[o]/255,gg=d[o+1]/255,b=d[o+2]/255;
    col[i*3]=r;col[i*3+1]=gg;col[i*3+2]=b;
    uv[i*2]=(x+.5)/gW; uv[i*2+1]=1-(y+.5)/gH;
    lum[i]=.299*r+.587*gg+.114*b;
    rnd[i*3]=Math.random();rnd[i*3+1]=Math.random();rnd[i*3+2]=Math.random();
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('aColor',new THREE.BufferAttribute(col,3));
  geo.setAttribute('aUV',new THREE.BufferAttribute(uv,2));
  geo.setAttribute('aLum',new THREE.BufferAttribute(lum,1));
  geo.setAttribute('aRnd',new THREE.BufferAttribute(rnd,3));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),10);
  // tamaño del punto según la densidad, para que la imagen quede cubierta
  const sizeK=Math.sqrt(70000/N)*(isMobile?1.15:1);
  uni={uTime:{value:0},uSize:{value:P.size*sizeK*2.3},uDPR:{value:Math.min(devicePixelRatio,2)},uDepth:{value:P.depth},uDisp:{value:P.disp},
    uBrush:{value:P.brush},uAspect:{value:Math.min(imgAspect,1.9)},uWFlat:{value:1},uWRelief:{value:0},uWSphere:{value:0},uFlow:{value:0},
    uPtr:{value:new THREE.Vector2(9,9)},uPtrOn:{value:0},uScreenAspect:{value:innerWidth/innerHeight}};
  uni._sizeK=sizeK;
  const mat=new THREE.ShaderMaterial({uniforms:uni,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false});
  if(pts){scene.remove(pts);pts.geometry.dispose();pts.material.dispose();}
  pts=new THREE.Points(geo,mat); scene.add(pts);
  palette(d,gW,gH);
}

// ── Paleta: k-means rápido sobre una muestra de la imagen ──
function palette(d,gW,gH){
  const S=[]; const step=Math.max(1,Math.floor(gW*gH/3000));
  for(let i=0;i<gW*gH;i+=step)S.push([d[i*4],d[i*4+1],d[i*4+2]]);
  const K=5; let C=[]; for(let k=0;k<K;k++)C.push(S[Math.floor((k+.5)/K*S.length)].slice());
  let cnt=new Array(K).fill(0);
  for(let it=0;it<8;it++){
    const sum=C.map(()=>[0,0,0]); cnt=new Array(K).fill(0);
    S.forEach(p=>{let bi=0,bd=1e9;C.forEach((c,k)=>{const dd=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;if(dd<bd){bd=dd;bi=k;}});sum[bi][0]+=p[0];sum[bi][1]+=p[1];sum[bi][2]+=p[2];cnt[bi]++;});
    C=C.map((c,k)=>cnt[k]?[sum[k][0]/cnt[k],sum[k][1]/cnt[k],sum[k][2]/cnt[k]]:c);
  }
  const order=C.map((c,k)=>({c,n:cnt[k]})).sort((a,b)=>b.n-a.n);
  const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
  document.getElementById('pal-sw').innerHTML=order.map(o=>`<span class="sw"><i style="background:${hex(o.c)}"></i><b>${hex(o.c)}</b></span>`).join('');
}

// ── Formas ──
document.querySelectorAll('.modes .mode-btn').forEach(b=>b.addEventListener('click',()=>{
  const m=+b.dataset.mode; if(m===state.mode)return;
  state.mode=m; state.tw=[m===0?1:0,m===1?1:0,m===2?1:0]; state.lastSwitch=clock;
  document.querySelectorAll('.modes .mode-btn').forEach(x=>x.classList.toggle('active',x===b));
  if(m===2){ry=0;}
}));

// ── Ajustes ──
const bindR=(id,key,uk,k)=>document.getElementById(id).addEventListener('input',e=>{P[key]=+e.target.value;if(uni)uni[uk].value=P[key]*(k?uni._sizeK*2.3:1);});
bindR('s-size','size','uSize',true); bindR('s-depth','depth','uDepth'); bindR('s-disp','disp','uDisp'); bindR('s-brush','brush','uBrush');
document.getElementById('btn-set').addEventListener('click',e=>{const c=document.getElementById('ctrl');c.classList.toggle('open');e.currentTarget.classList.toggle('on');e.currentTarget.setAttribute('aria-expanded',c.classList.contains('open'));});

// ── Cámara: arrastrar para girar con inercia, rueda o pellizco para acercar ──
let drag=false,lx=0,ly=0,vx=0,vy=0,rx=0,ry=0,zoom=1,tzoom=1,pinch=null;
const el=renderer.domElement;
const ptr=new THREE.Vector2(9,9); let ptrOn=0, ptrTarget=0;
function setPtr(x,y){ptr.set(x/innerWidth*2-1,-(y/innerHeight)*2+1);}
el.addEventListener('pointerdown',e=>{drag=true;lx=e.clientX;ly=e.clientY;vx=vy=0;el.setPointerCapture(e.pointerId);if(e.pointerType!=='mouse'){setPtr(e.clientX,e.clientY);ptrTarget=1;}});
el.addEventListener('pointermove',e=>{
  setPtr(e.clientX,e.clientY); ptrTarget=1;
  if(!drag||pinch)return;
  const dx=e.clientX-lx,dy=e.clientY-ly; lx=e.clientX;ly=e.clientY;
  vy+=dx*.0016; vx+=dy*.0016;
});
const endP=e=>{drag=false;if(e.pointerType!=='mouse')ptrTarget=0;};
el.addEventListener('pointerup',endP); el.addEventListener('pointercancel',endP);
el.addEventListener('pointerleave',()=>{ptrTarget=0;});
el.addEventListener('wheel',e=>{e.preventDefault();tzoom=Math.max(.45,Math.min(2.6,tzoom*Math.exp(e.deltaY*.0012)));},{passive:false});
el.addEventListener('touchstart',e=>{if(e.touches.length===2){pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);}},{passive:true});
el.addEventListener('touchmove',e=>{if(e.touches.length===2&&pinch){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);tzoom=Math.max(.45,Math.min(2.6,tzoom*pinch/d));pinch=d;}},{passive:true});
el.addEventListener('touchend',e=>{if(e.touches.length<2)pinch=null;},{passive:true});

// ── Carga ──
const fi=document.getElementById('fi'), uzone=document.getElementById('uzone');
document.getElementById('cbtn').addEventListener('click',e=>{e.stopPropagation();fi.click();});
uzone.addEventListener('click',()=>fi.click());
uzone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fi.click();}});
fi.addEventListener('change',e=>e.target.files[0]&&readFile(e.target.files[0]));
uzone.addEventListener('dragover',e=>{e.preventDefault();uzone.classList.add('over');});
uzone.addEventListener('dragleave',()=>uzone.classList.remove('over'));
uzone.addEventListener('drop',e=>{e.preventDefault();uzone.classList.remove('over');const f=e.dataTransfer.files[0];f&&readFile(f);});
document.querySelectorAll('[data-sample]').forEach(b=>b.addEventListener('click',()=>loadSrc(b.dataset.sample)));

function prog(p,t){document.getElementById('lfill').style.width=p+'%';if(t)document.getElementById('ltxt').textContent=t;}
function readFile(f){
  if(!/^image\//.test(f.type)){alert('Ese archivo no es una imagen.');return;}
  const r=new FileReader(); r.onload=e=>loadSrc(e.target.result); r.readAsDataURL(f);
}
function loadSrc(src){
  const L=document.getElementById('loading'); L.classList.add('vis'); prog(25,'Leyendo la imagen');
  const img=new Image();
  img.onload=()=>{
    prog(60,'Cada píxel, una partícula');
    setTimeout(()=>{
      try{ build(img); }catch(err){ L.classList.remove('vis'); alert('No se ha podido leer esa imagen. Prueba con otra.'); return; }
      prog(100,'');
      // entra desde la dispersión, como si la imagen se formara
      state.mode=0; state.w=[1,0,0]; state.tw=[1,0,0]; state.flow=1.6; state.lastSwitch=clock;
      document.querySelectorAll('.modes .mode-btn').forEach(x=>x.classList.toggle('active',x.dataset.mode==='0'));
      rx=ry=vx=vy=0; tzoom=zoom=1;
      setTimeout(()=>{
        L.classList.remove('vis');
        document.getElementById('upload-screen').classList.add('out');
        ['hud-top','hud-bot','hint'].forEach(id=>document.getElementById(id).classList.add('vis'));
        clearTimeout(window._hintT); window._hintT=setTimeout(()=>document.getElementById('hint').classList.remove('vis'),6000);
      },250);
    },80);
  };
  img.onerror=()=>{L.classList.remove('vis');alert('No se ha podido abrir esa imagen.');};
  img.src=src;
}
document.getElementById('btn-reset').addEventListener('click',()=>{
  document.getElementById('upload-screen').classList.remove('out');
  ['hud-top','hud-bot','hint'].forEach(id=>document.getElementById(id).classList.remove('vis'));
  document.getElementById('ctrl').classList.remove('open');
  fi.value='';
});
document.getElementById('btn-shot').addEventListener('click',()=>{
  renderer.render(scene,camera);
  const a=document.createElement('a'); a.download='simbiosis-lab-'+Date.now()+'.png'; a.href=renderer.domElement.toDataURL('image/png'); a.click();
});

// ── Bucle ──
let clock=0, last=performance.now();
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min(.05,(now-last)/1000); last=now; clock+=dt;
  if(uni){
    uni.uTime.value=clock;
    // pesos de cada forma: viaje suave
    const k=1-Math.exp(-dt*2.2);
    for(let i=0;i<3;i++)state.w[i]+=(state.tw[i]-state.w[i])*k;
    const sw=state.w[0]+state.w[1]+state.w[2];
    uni.uWFlat.value=state.w[0]/sw; uni.uWRelief.value=state.w[1]/sw; uni.uWSphere.value=state.w[2]/sw;
    // al cambiar de forma las partículas se abren y vuelven
    const since=clock-state.lastSwitch;
    const bump=Math.sin(Math.min(1,since/1.4)*Math.PI)*.55;
    state.flow*=Math.exp(-dt*1.6);
    uni.uFlow.value=Math.max(bump,state.flow);
    ptrOn+=(ptrTarget-ptrOn)*(1-Math.exp(-dt*6));
    uni.uPtr.value.copy(ptr); uni.uPtrOn.value=ptrOn;
  }
  zoom+=(tzoom-zoom)*(1-Math.exp(-dt*5));
  camera.position.z=baseZ()*zoom;
  if(!drag){vx*=.92;vy*=.92;}
  rx+=vx; ry+=vy;
  rx=Math.max(-1.2,Math.min(1.2,rx));
  if(pts){
    const sphere=state.mode===2;
    // la esfera gira sola; el lienzo y el relieve solo se mecen un poco
    if(!drag&&Math.abs(vy)<.0005){ if(sphere)ry+=dt*.12; else { ry+=(Math.sin(clock*.25)*.18-ry)*dt*.6; rx+=(Math.sin(clock*.2)*.08-rx)*dt*.6; } }
    pts.rotation.set(rx,ry,0);
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  if(uni)uni.uScreenAspect.value=innerWidth/innerHeight;
});
