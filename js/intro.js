// ═══════════════════════════════════════════
//  SIMBIOSIS · Intro: los tres nodos convergen en el isotipo
// ═══════════════════════════════════════════
// ── INTRO ANIMATION (high DPI, orbital paths) ──
(function(){
  const intro=document.getElementById('intro');
  const c=document.getElementById('ic');
  const ctx=c.getContext('2d');
  const itxt=document.getElementById('intro-text');
  const dpr=window.devicePixelRatio||1;
  let W,H;
  function sz(){
    W=window.innerWidth;H=window.innerHeight;
    c.width=W*dpr;c.height=H*dpr;
    c.style.width=W+'px';c.style.height=H+'px';
    ctx.scale(dpr,dpr);
  }
  sz();window.addEventListener('resize',()=>{ctx.resetTransform();sz();},{passive:true});

  // Phases
  const ORBIT=2.2,CONV=1.1,HOLD=0.3,FADE=0.6,TOTAL=ORBIT+CONV+HOLD+FADE;

  // Orbital parameters for 3 dots
  // Each orbits around center with different radius, speed, phase
  const orbs=[
    {cx:0,cy:0,or:0.28,oa:Math.PI*.15,os:1.1,bigR:16,phase:0},    // large
    {cx:0,cy:0,or:0.22,oa:Math.PI*1.2,os:-0.8,bigR:11,phase:1.1},  // medium
    {cx:0,cy:0,or:0.16,oa:Math.PI*0.7,os:1.6,bigR:7,phase:2.2},   // small
  ];

  let t0=null;
  function eio(t){return t<.5?2*t*t:-1+(4-2*t)*t;}
  function epow(t,p){return 1-Math.pow(1-t,p);}

  function getNavTargets(){
    const svg=document.getElementById('nav-iso-svg');
    let br={left:48,top:19,width:22,height:19};
    try{if(svg)br=svg.getBoundingClientRect();}catch(e){}
    const sc=22/52.29;
    return [
      {x:br.left+10.32*sc,y:br.top+41.51*sc,r:10.32*sc},
      {x:br.left+42.57*sc,y:br.top+32.48*sc,r:9.72*sc},
      {x:br.left+17.51*sc,y:br.top+9.15*sc,r:9.15*sc},
    ];
  }

  function frame(ts){
    if(!t0)t0=ts;
    const el=(ts-t0)/1000;
    ctx.clearRect(0,0,W,H);

    const cx=W/2,cy=H/2;
    const tgts=getNavTargets();

    // orbit fraction
    let orbitF=Math.min(1,el/ORBIT);
    // convergence fraction
    let convF=0;
    if(el>ORBIT)convF=eio(Math.min(1,(el-ORBIT)/CONV));
    // alpha
    let alpha=1;
    if(el>ORBIT+CONV+HOLD)alpha=Math.max(0,1-(el-ORBIT-CONV-HOLD)/FADE);

    // Connection lines: appear mid-orbit, fade OUT sharply as convergence starts
    if(orbitF>.35&&convF<.15){
      // lineAlpha: ramps up during orbit, drops to 0 as convF approaches .15
      const appearFrac=Math.min(1,(orbitF-.35)/.3);
      const disappearFrac=convF/.15;
      const lineAlpha=appearFrac*(1-disappearFrac)*.14;
      if(lineAlpha>0.002){
        const positions=orbs.map((o)=>{
          const a=o.oa+el*o.os;
          const r=Math.min(W,H)*o.or;
          return{x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r};
        });
        ctx.strokeStyle=`rgba(5,5,5,${lineAlpha})`;
        ctx.lineWidth=.8;
        for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
          ctx.beginPath();ctx.moveTo(positions[i].x,positions[i].y);
          ctx.lineTo(positions[j].x,positions[j].y);ctx.stroke();
        }
      }
    }

    ctx.fillStyle='#050505';
    orbs.forEach((o,i)=>{
      const t=tgts[i];
      const a=o.oa+el*o.os;
      const r=Math.min(W,H)*o.or;
      const ox=cx+Math.cos(a)*r;
      const oy=cy+Math.sin(a)*r;
      const px=ox+(t.x-ox)*convF;
      const py=oy+(t.y-oy)*convF;
      const pr=o.bigR+(t.r-o.bigR)*convF;
      ctx.globalAlpha=alpha;
      ctx.beginPath();ctx.arc(px,py,Math.max(pr,1),0,Math.PI*2);ctx.fill();
    });
    ctx.globalAlpha=1;

    // Text fade in during orbit
    // intro text hidden

    if(el<TOTAL)requestAnimationFrame(frame);
    else{
      intro.classList.add('out');
      setTimeout(finishIntro,700);
    }
  }

  // Al terminar la intro: aparece la web y se abre la sección de la dirección (#lab, #obras…)
  function finishIntro(){
    intro.style.display='none';
    document.getElementById('nav').classList.add('vis');
    if(location.hash) routeFromHash(); else observePage('home');
    startBreath();
    initConceptCanvas();
  }

  // Si se llega con una dirección (por ejemplo al volver de un Lab), no se repite la intro
  if(location.hash){ intro.style.display='none'; finishIntro(); }
  else requestAnimationFrame(frame);
})();
