// ═══════════════════════════════════════════
//  SIMBIOSIS · Visor del cuadro
// ═══════════════════════════════════════════
// El cuadro aislado sobre blanco. Se puede acercar con la rueda, con el pellizco
// en móvil o con los botones, y moverse arrastrando, como si fuera el lienzo.

(function(){
  const pv=document.getElementById('pv'), stage=document.getElementById('pv-stage'), img=document.getElementById('pv-img');
  if(!pv)return;
  const st={s:1,x:0,y:0,fit:1,min:.5,max:8};
  const ptrs=new Map(); let pinch=null, last=null;

  function apply(){
    img.style.transform='translate(-50%,-50%) translate('+st.x+'px,'+st.y+'px) scale('+st.s+')';
    document.getElementById('pv-pct').textContent=Math.round(st.s/st.fit*100)+' %';
  }
  // que el cuadro no se pierda fuera de la pantalla
  function clampPos(){
    const w=img.naturalWidth*st.s, h=img.naturalHeight*st.s, W=stage.clientWidth, H=stage.clientHeight;
    const mx=Math.max(0,(w-W)/2)+W*.25, my=Math.max(0,(h-H)/2)+H*.25;
    st.x=Math.max(-mx,Math.min(mx,st.x)); st.y=Math.max(-my,Math.min(my,st.y));
  }
  window.pvFit=function(anim){
    if(!img.naturalWidth)return;
    const W=stage.clientWidth, H=stage.clientHeight;
    st.fit=Math.min(W*.86/img.naturalWidth, H*.86/img.naturalHeight);
    st.min=st.fit*.6; st.max=Math.max(st.fit*10,1.5);
    st.s=st.fit; st.x=0; st.y=0;
    img.classList.toggle('pv-anim',!!anim); apply();
  };
  // acercar hacia un punto (px dentro del escenario, relativos al centro)
  function zoomAt(k,px,py){
    const ns=Math.max(st.min,Math.min(st.max,st.s*k)), r=ns/st.s;
    st.x=px-(px-st.x)*r; st.y=py-(py-st.y)*r; st.s=ns; clampPos(); apply();
  }
  window.pvZoom=function(k){ img.classList.add('pv-anim'); zoomAt(k,0,0); };

  window.openPV=function(){
    const w=(typeof WD!=='undefined')&&WD[curDetId]; if(!w)return;
    document.getElementById('pv-tit').textContent=w.tit+' · '+w.art;
    img.alt=w.tit;
    pv.hidden=false; document.body.classList.add('no-scroll');
    requestAnimationFrame(()=>pv.classList.add('open'));
    const src=w.zimg||w.img;
    if(img.getAttribute('src')!==src){ img.onload=()=>pvFit(false); img.src=src; } else pvFit(false);
    document.addEventListener('keydown',onKey);
  };
  window.closePV=function(){
    pv.classList.remove('open'); document.body.classList.remove('no-scroll');
    document.removeEventListener('keydown',onKey);
    setTimeout(()=>{ if(!pv.classList.contains('open'))pv.hidden=true; },260);
  };
  function onKey(e){
    if(e.key==='Escape')closePV();
    else if(e.key==='+'||e.key==='=')pvZoom(1.4);
    else if(e.key==='-')pvZoom(1/1.4);
    else if(e.key==='0')pvFit(true);
  }
  const rel=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left-r.width/2, e.clientY-r.top-r.height/2];};
  stage.addEventListener('wheel',e=>{
    e.preventDefault(); img.classList.remove('pv-anim');
    const p=rel(e); zoomAt(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)),p[0],p[1]);
  },{passive:false});
  stage.addEventListener('dblclick',e=>{
    img.classList.add('pv-anim'); const p=rel(e);
    if(st.s>st.fit*1.6)pvFit(true); else zoomAt(2.6,p[0],p[1]);
  });
  stage.addEventListener('pointerdown',e=>{
    stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    img.classList.remove('pv-anim'); stage.classList.add('drag');
    if(ptrs.size===2){const a=[...ptrs.values()];pinch={d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])};}
    last=[e.clientX,e.clientY];
  });
  stage.addEventListener('pointermove',e=>{
    if(!ptrs.has(e.pointerId))return;
    ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    if(ptrs.size===2&&pinch){
      const a=[...ptrs.values()], d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);
      const r=stage.getBoundingClientRect(), cx=(a[0][0]+a[1][0])/2-r.left-r.width/2, cy=(a[0][1]+a[1][1])/2-r.top-r.height/2;
      zoomAt(d/pinch.d,cx,cy); pinch.d=d; return;
    }
    if(ptrs.size===1&&last){ st.x+=e.clientX-last[0]; st.y+=e.clientY-last[1]; last=[e.clientX,e.clientY]; clampPos(); apply(); }
  });
  const up=e=>{ ptrs.delete(e.pointerId); if(ptrs.size<2)pinch=null; if(!ptrs.size){stage.classList.remove('drag');last=null;} else last=[...ptrs.values()][0]; };
  stage.addEventListener('pointerup',up); stage.addEventListener('pointercancel',up);
  addEventListener('resize',()=>{ if(!pv.hidden)pvFit(false); });
})();
