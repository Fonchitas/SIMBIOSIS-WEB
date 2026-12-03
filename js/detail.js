// ═══════════════════════════════════════════
//  SIMBIOSIS · Página de obra: reproductor, visual, rasca, pack, invitación al Lab
// ═══════════════════════════════════════════
let dAnim=null,curAudio=null,playing=false,timerID=null,curDetId="olas";

function openDet(id,opts){
  const w=WD[id];if(!w)return;
  curDetId=id;
  // Stop any playing audio
  if(curAudio){curAudio.pause();curAudio.currentTime=0;}
  playing=false;clearInterval(timerID);
  document.getElementById('dimg').src=w.img;
  document.getElementById('dart').textContent=w.art;
  document.getElementById('dtit').textContent=w.tit;
  document.getElementById('datm').textContent=w.atm;
  document.getElementById('ptit').textContent=w.pt;
  document.getElementById('psub').textContent=w.ps;
  document.getElementById('dvd').textContent=w.vd;
  const vdet=document.getElementById('vid-det');
  if(vdet&&w.vid){vdet.src=w.vid;vdet.load();vdet.play().catch(()=>{});}
  document.getElementById('dat').textContent=w.at;
  document.getElementById('dab').textContent=w.ab;
  document.getElementById('dpal').innerHTML=w.pal.map(c=>`<div class="ddot" style="background:${c};"></div>`).join('');
  document.getElementById('dtags').innerHTML=w.tags.map(t=>`<span class="dtag">${t}</span>`).join('');
  document.getElementById('dpm').innerHTML=w.pm.map(p=>`<div class="ri"><span class="rn">${p.k}</span><span class="rd">${p.v}</span></div>`).join('');
  document.getElementById('drf').innerHTML=w.rf.map(r=>`<div class="ri"><span class="rn">${r.n}</span><span class="rd">${r.d}</span></div>`).join('');
  document.getElementById('dnx').onclick=()=>openDet(w.nx);
  document.getElementById('ab-name').textContent=w.art;
  document.getElementById('ab-bio').textContent=w.bio;
  document.getElementById('ab-ig').href=w.ig;
  document.getElementById('ab-web').href=w.web;
  document.getElementById('ab-works').innerHTML=`<img src="${w.img}" style="width:48px;height:48px;object-fit:cover;">`;
  document.getElementById('pimg').src=w.img;
  document.getElementById('pname').textContent='Pack · '+w.tit;
  // Set audio reference
  curAudio=document.getElementById(w.audio);
  curWaveCols=w.cols;
  playing=false;clearInterval(timerID);
  if(waveAnimId){cancelAnimationFrame(waveAnimId);waveAnimId=null;}
  if(sourceNode){try{sourceNode.disconnect();}catch(e){}}
  sourceNode=null;
  document.getElementById('pfl').style.width='0%';
  document.getElementById('ptime').textContent='0:00 / 0:00';
  document.getElementById('pico').innerHTML='<path d="M1 1L9 6L1 11V1Z"/>';document.getElementById('pb').classList.remove('on');
  // Start idle wave after render
  setTimeout(()=>{{if(!waveAnimId)drawWave();}},400);
  // Botón directo al Lab de esta obra, justo debajo del reproductor
  const lb=document.getElementById('det-lab-btn');
  if(lb&&LABS[id]){lb.href=LABS[id].href;lb.style.setProperty('--lc',LABS[id].accent);document.getElementById('det-lab-txt').textContent='Explorar '+w.tit+' en el Lab';}
  gp('det',opts);
  setTimeout(()=>initDetC(id),300);packLoad(id);
  setTimeout(()=>initLabInvite(w),400);
  setTimeout(()=>initScratch(),350);
}

function fmt(s){const m=Math.floor(s/60),sec=Math.floor(s%60);return m+':'+(sec<10?'0':'')+sec;}

// Web Audio for waveform
let audioCtx=null,analyser=null,sourceNode=null,waveAnimId=null,curWaveCols=null;

function initAudioCtx(){
  if(!audioCtx){
    audioCtx=new(window.AudioContext||window.webkitAudioContext)();
    analyser=audioCtx.createAnalyser();
    analyser.fftSize=512;
    analyser.smoothingTimeConstant=.8;
    analyser.connect(audioCtx.destination);
  }
}

function connectAudioSource(audioEl){
  if(sourceNode){try{sourceNode.disconnect();}catch(e){}}
  initAudioCtx();
  sourceNode=audioCtx.createMediaElementSource(audioEl);
  sourceNode.connect(analyser);
  if(audioCtx.state==='suspended')audioCtx.resume();
}

// ── Reproductor: ecualizador hecho de partículas ──
// Igual para todas las obras: fondo blanco y tinta negra. Cada columna es una
// banda de frecuencia (graves en el centro, agudos hacia los lados) dibujada con
// puntos muy pequeños apilados, y desde lo alto de cada columna saltan algunas
// partículas sueltas que suben y caen con la música.
const WV={P:[],env:new Float32Array(28),mx:new Float32Array(28).fill(.15),last:0,t:0,acc:0};
const WV_MAX=700;
function drawWave(now){
  const c=document.getElementById('wave-canvas');
  if(!c||!c.offsetParent){WV.last=0;waveAnimId=requestAnimationFrame(drawWave);return;}
  const ctx=c.getContext('2d'), dpr=Math.min(window.devicePixelRatio||1,2);
  const cw=c.offsetWidth,ch=c.offsetHeight;
  if(c.width!==Math.round(cw*dpr)||c.height!==Math.round(ch*dpr)){c.width=Math.round(cw*dpr);c.height=Math.round(ch*dpr);}
  const W=c.width,H=c.height;
  now=now||performance.now(); const dt=Math.min(.05,(now-(WV.last||now))/1000); WV.last=now; WV.t+=dt;
  let fd=null, live=false;
  if(analyser&&playing&&sourceNode){
    try{fd=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(fd);let sm=0;for(let i=0;i<fd.length;i++)sm+=fd[i];live=sm>fd.length*2;}catch(e){}
  }
  const B=WV.env.length;
  for(let b=0;b<B;b++){
    let v;
    if(live){const f0=Math.floor(Math.pow(b/B,1.7)*fd.length*.34)+1, f1=Math.max(f0+1,Math.floor(Math.pow((b+1)/B,1.7)*fd.length*.34)+1);
      let m=0;for(let k=f0;k<f1;k++)m+=fd[k];v=m/(f1-f0)/255;
      WV.mx[b]=Math.max(v,WV.mx[b]*Math.exp(-dt/6),.025); v=Math.min(1,Math.pow(v/WV.mx[b],1.5)*.95);}
    else if(playing){v=.35+.25*Math.sin(WV.t*1.1+b*.45)*Math.sin(WV.t*.43+b*.11)+.12*Math.sin(WV.t*2.6+b);}
    else v=0;
    WV.env[b]+=(v-WV.env[b])*(1-Math.exp(-dt/(v>WV.env[b]?.05:.28)));
  }
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);
  // columnas: B a cada lado del centro, en espejo
  const cols=B*2, gap=W/cols, dot=Math.max(1,dpr*.9), step=dpr*2.6, top=H*.12, base=H-dpr*4;
  const colEnv=k=>WV.env[Math.min(B-1,Math.floor(Math.abs(k+.5-B)))];
  ctx.fillStyle='#050505';
  for(let k=0;k<cols;k++){
    const e=colEnv(k), h=(base-top)*(.04+.96*e), x=(k+.5)*gap;
    const n=Math.max(1,Math.floor(h/step));
    for(let j=0;j<n;j++){
      const y=base-j*step, f=j/n;
      ctx.globalAlpha=.9-.55*f;
      ctx.fillRect(Math.round(x-dot/2+(j%2?dpr*.6:-dpr*.6)),Math.round(y),dot,dot);
    }
    // chispas: saltan desde lo alto de la columna
    if(playing&&Math.random()<dt*(4+e*26)&&WV.P.length<WV_MAX){
      WV.P.push({x:x+(Math.random()-.5)*gap*.5,y:base-h,vy:-(H*(.25+Math.random()*.6)*(.4+e)),vx:(Math.random()-.5)*dpr*14,age:0});
    }
  }
  const g=H*3.2, out=[];
  for(const p of WV.P){
    p.age+=dt; p.vy+=g*dt; p.y+=p.vy*dt; p.x+=p.vx*dt;
    if(p.y>base||p.age>1.6)continue;
    out.push(p);
    ctx.globalAlpha=Math.max(0,.8-p.age*.5);
    ctx.fillRect(Math.round(p.x),Math.round(p.y),dot,dot);
  }
  WV.P=out; ctx.globalAlpha=1;
  waveAnimId=requestAnimationFrame(drawWave);
}
// saltar a un punto de la canción
(function(){
  const tr=document.getElementById('ptrk'); if(!tr)return;
  const seek=x=>{ if(!curAudio||!curAudio.duration)return; const r=tr.getBoundingClientRect(); const f=Math.min(1,Math.max(0,(x-r.left)/r.width));
    curAudio.currentTime=f*curAudio.duration; document.getElementById('pfl').style.width=(f*100)+'%';
    document.getElementById('ptime').textContent=fmt(curAudio.currentTime)+' / '+fmt(curAudio.duration); };
  tr.addEventListener('click',e=>seek(e.clientX));
  tr.addEventListener('keydown',e=>{ if(!curAudio||!curAudio.duration)return; if(e.key==='ArrowRight')curAudio.currentTime+=5; if(e.key==='ArrowLeft')curAudio.currentTime-=5; });
})();
if(!waveAnimId)waveAnimId=requestAnimationFrame(drawWave);

function togPlay(){
  if(!curAudio)return;
  playing=!playing;
  if(playing){
    if(!sourceNode||sourceNode.mediaElement!==curAudio){
      try{connectAudioSource(curAudio);}catch(e){}
    }
    if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume();
    curAudio.play().catch(()=>{});
    document.getElementById('pico').innerHTML='<rect x="1" y="1" width="3" height="10"/><rect x="6" y="1" width="3" height="10"/>';document.getElementById('pb').classList.add('on');
    timerID=setInterval(()=>{
      if(!curAudio.duration)return;
      const pct=(curAudio.currentTime/curAudio.duration)*100;
      document.getElementById('pfl').style.width=pct+'%';
      document.getElementById('ptime').textContent=fmt(curAudio.currentTime)+' / '+fmt(curAudio.duration);
    },250);
  }else{
    curAudio.pause();clearInterval(timerID);
    document.getElementById('pico').innerHTML='<path d="M1 1L9 6L1 11V1Z"/>';document.getElementById('pb').classList.remove('on');
  }
}

// Viz fullscreen
let vizFull=false;
function toggleVizFull(){
  openVizModal();
}
function openVizModal(){
  const modal=document.getElementById('viz-modal');
  const vm=document.getElementById('vm-video');
  const w=WD[curDetId];
  if(!modal||!vm||!w)return;
  const inline=document.getElementById('vid-det');
  vm.src=w.vid;
  if(w.poster)vm.poster=w.poster;
  vm.muted=false;
  // sigue desde el mismo punto que el vídeo de la página
  const t=inline&&!isNaN(inline.currentTime)?inline.currentTime:0;
  vm.addEventListener('loadedmetadata',function once(){vm.removeEventListener('loadedmetadata',once);try{vm.currentTime=t;}catch(e){}},{once:true});
  vm.load();
  modal.classList.add('open');
  document.body.style.overflow='hidden';
  document.addEventListener('keydown',escVizModal);
  if(inline)inline.pause();
  vm.play().catch(()=>{vm.muted=true;vm.play().catch(()=>{});});
  // pantalla completa sobre el propio vídeo: así su botón de salir funciona igual que Esc
  if(vm.requestFullscreen){vm.requestFullscreen().catch(()=>{});}
  else if(vm.webkitRequestFullscreen){vm.webkitRequestFullscreen();}
  else if(vm.webkitEnterFullscreen){try{vm.webkitEnterFullscreen();}catch(e){}}
}
function closeVizModal(){
  const modal=document.getElementById('viz-modal');
  const vm=document.getElementById('vm-video');
  if(vm){vm.pause();vm.removeAttribute('src');vm.load();}
  if(!modal)return;
  modal.classList.remove('open');
  document.body.style.overflow='';
  document.removeEventListener('keydown',escVizModal);
  if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
  else if(document.webkitFullscreenElement&&document.webkitExitFullscreen)document.webkitExitFullscreen();
  const inline=document.getElementById('vid-det');
  if(inline)inline.play().catch(()=>{});
}
// Si se sale de pantalla completa con Esc o el botón del sistema, se cierra también el modal
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{
  const modal=document.getElementById('viz-modal');
  if(!(document.fullscreenElement||document.webkitFullscreenElement)&&modal&&modal.classList.contains('open'))closeVizModal();
}));
const vmEl=document.getElementById('vm-video');
if(vmEl)vmEl.addEventListener('webkitendfullscreen',()=>closeVizModal());
function escVizModal(e){if(e.key==='Escape')closeVizModal();}
// Close on backdrop click
document.getElementById('viz-modal').addEventListener('click',function(e){
  if(e.target===this)closeVizModal();
});

// Audio ends
['audio-olas','audio-campo'].forEach(id=>{
  const el=document.getElementById(id);
  if(el)el.addEventListener('ended',()=>{
    playing=false;clearInterval(timerID);
    document.getElementById('pico').innerHTML='<path d="M1 1L9 6L1 11V1Z"/>';document.getElementById('pb').classList.remove('on');
    document.getElementById('pfl').style.width='100%';
  });
});

function initDetC(wid){
  const c=document.getElementById('cvdet');if(!c)return;
  const ctx=c.getContext('2d');
  const dpr=window.devicePixelRatio||1;
  const W=c.offsetWidth||600,H=c.offsetHeight||338;
  c.width=W*dpr;c.height=H*dpr;
  ctx.scale(dpr,dpr);
  const w=WD[wid];const cols=w?w.cols:['#888','#aaa'];
  const pts=[];
  for(let i=0;i<160;i++){
    const a=Math.random()*Math.PI*2,r=(.1+Math.random()*.4)*(Math.min(W,H)/2);
    pts.push({x:W/2+Math.cos(a)*r,y:H/2+Math.sin(a)*r,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25,r:Math.random()*1.6+.4,col:cols[i%cols.length],op:Math.random()*.5+.2,ph:Math.random()*Math.PI*2});
  }
  if(dAnim)cancelAnimationFrame(dAnim);
  function draw(){
    ctx.clearRect(0,0,W,H);const t=Date.now()/1000;
    for(let i=0;i<pts.length;i+=2)for(let j=i+2;j<pts.length;j+=2){
      const dx=pts[i].x-pts[j].x,dy=pts[i].y-pts[j].y,d2=dx*dx+dy*dy;
      if(d2<4225){ctx.beginPath();ctx.moveTo(pts[i].x,pts[i].y);ctx.lineTo(pts[j].x,pts[j].y);ctx.strokeStyle=`rgba(255,255,255,${(1-Math.sqrt(d2)/65)*.035})`;ctx.lineWidth=.5;ctx.stroke();}
    }
    pts.forEach(p=>{
      p.x+=p.vx;p.y+=p.vy;
      if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle=p.col;ctx.globalAlpha=p.op*(Math.sin(t*1.3+p.ph)*.2+.8);ctx.fill();ctx.globalAlpha=1;
    });
    dAnim=requestAnimationFrame(draw);
  }draw();
}

// ── SCRATCH ──
let scrDone=false;
function initScratch(){
  scrDone=false;
  const cv=document.getElementById('scr-cv');if(!cv)return;
  const wrap=cv.parentElement;
  cv.width=wrap.offsetWidth||260;cv.height=40;
  const ctx=cv.getContext('2d');
  const g=ctx.createLinearGradient(0,0,cv.width,0);
  g.addColorStop(0,'#666');g.addColorStop(.5,'#999');g.addColorStop(1,'#666');
  ctx.fillStyle=g;ctx.fillRect(0,0,cv.width,cv.height);
  for(let x=0;x<cv.width;x+=5){ctx.strokeStyle='rgba(255,255,255,.08)';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,cv.height);ctx.stroke();}
  document.getElementById('scr-lbl').style.display='';
  document.getElementById('scr-rev').style.display='none';
  let dn=false;
  cv.onmousedown=e=>{dn=true;sc(e,ctx,cv);};
  cv.onmousemove=e=>{if(dn)sc(e,ctx,cv);};
  cv.onmouseup=()=>dn=false;
  cv.ontouchstart=e=>{e.preventDefault();dn=true;sc(e.touches[0],ctx,cv);};
  cv.ontouchmove=e=>{e.preventDefault();if(dn)sc(e.touches[0],ctx,cv);};
  cv.ontouchend=()=>dn=false;
}
function sc(e,ctx,cv){
  const r=cv.getBoundingClientRect();
  ctx.globalCompositeOperation='destination-out';
  ctx.beginPath();ctx.arc(e.clientX-r.left,e.clientY-r.top,13,0,Math.PI*2);ctx.fill();
  if(!scrDone){
    const id=ctx.getImageData(0,0,cv.width,cv.height);
    let t=0;for(let i=3;i<id.data.length;i+=4)if(id.data[i]<64)t++;
    if(t/(cv.width*cv.height)>.5){
      scrDone=true;ctx.fillRect(0,0,cv.width,cv.height);
      document.getElementById('scr-lbl').style.display='none';
      document.getElementById('scr-rev').style.display='';
    }
  }
}

// ── INVITACIÓN AL LAB ──
// A la izquierda se ve el propio Lab en movimiento (grabación recortada, sin interfaz).
// Todo el bloque lleva al Lab de esta obra.
function initLabInvite(w){
  const v=document.getElementById('li-video');
  const left=document.getElementById('li-left');
  const lab=LABS[curDetId];
  if(left&&lab)left.href=lab.href;
  if(v&&w&&w.labVid&&v.getAttribute('src')!==w.labVid){
    v.poster=lab&&lab.poster?lab.poster:'';
    v.src=w.labVid;v.load();v.play().catch(()=>{});
  }
  const title=document.getElementById('li-title');
  if(title)title.textContent=`Explora "${w.tit}" en el Lab`;
  const btn=document.getElementById('li-btn');
  if(btn&&lab)btn.href=lab.href;
}

// ── FORM ──

let packIdx=0;
function packN(){var w=curDetId&&WD[curDetId];return w&&w.slides?w.slides.length:1;}
function packGo(i){
  var n=packN(); packIdx=(i+n)%n;
  document.getElementById('pack-slides').style.transform='translateX('+(-100*packIdx)+'%)';
  var w=WD[curDetId], cap=document.getElementById('pack-cap'), cnt=document.getElementById('pack-count');
  if(cap&&w&&w.slides)cap.textContent=(w.slides[packIdx]&&w.slides[packIdx].cap)||'';
  if(cnt)cnt.textContent=String(packIdx+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
}
function packNav(dir){packGo(packIdx+dir);}
function packLoad(id){
  var w=WD[id];if(!w||!w.slides)return;
  var box=document.getElementById('pack-slides'); box.innerHTML='';
  w.slides.forEach(function(s,i){
    var img=document.createElement('img'); img.src=s.url; img.alt=s.cap||''; if(i)img.loading='lazy'; box.appendChild(img);
  });
  document.querySelector('.pack-ctl').style.display=w.slides.length>1?'':'none';
  packGo(0);
  // fotograma del visual 3D, debajo del vídeo
  var st=document.getElementById('viz-still');
  if(st){ if(w.still){st.src=w.still;st.alt='Fotograma del visual de '+w.tit;st.parentNode.style.display='';} else st.parentNode.style.display='none'; }
}
// deslizar con el dedo
(function(){
  var car=document.getElementById('pack-car'); if(!car)return; var x0=null;
  car.addEventListener('touchstart',function(e){x0=e.touches[0].clientX;},{passive:true});
  car.addEventListener('touchend',function(e){ if(x0===null)return; var dx=e.changedTouches[0].clientX-x0; if(Math.abs(dx)>40)packNav(dx<0?1:-1); x0=null; });
})();

