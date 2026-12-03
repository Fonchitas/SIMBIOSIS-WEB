// ═══════════════════════════════════════════
//  SIMBIOSIS · Cursor de nodo
// ═══════════════════════════════════════════
// ── CURSOR — node that multiplies on click ──
(function initCursor(){
  const cv=document.getElementById('cursor-canvas');
  if(!cv)return;
  // en pantallas táctiles no hay cursor que seguir: no se dibuja nada
  if(window.matchMedia&&matchMedia('(hover: none), (pointer: coarse)').matches){cv.remove();return;}
  const ctx=cv.getContext('2d');
  const dpr=window.devicePixelRatio||1;
  let W,H;
  function szC(){W=cv.width=window.innerWidth*dpr;H=cv.height=window.innerHeight*dpr;cv.style.width=window.innerWidth+'px';cv.style.height=window.innerHeight+'px';}
  szC();window.addEventListener('resize',szC,{passive:true});

  let mx=0,my=0,isInk=false,isHover=false,overDark=false;
  // Particle nodes spawned on click
  const particles=[];

  document.addEventListener('mousemove',e=>{mx=e.clientX;my=e.clientY;});
  document.addEventListener('mousedown',e=>{
    // Spawn 3 orbiting particles
    for(let i=0;i<3;i++){
      const a=Math.random()*Math.PI*2;
      const spd=1.5+Math.random()*2;
      const r=[7,5,3.5][i];
      particles.push({
        x:mx,y:my,
        vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,
        r:r,life:1,decay:.025+Math.random()*.015,
        ink:isInk
      });
    }
  });

  // Hover state detection
  function updateInk(){
    const pg=document.querySelector('.pg.on');
    isInk=pg?pg.classList.contains('ink-page'):false;
  }

  function draw(){
    updateInk();
    ctx.clearRect(0,0,W,H);
    const scale=dpr;
    const fill=(isInk||overDark)?'#ffffff':'#050505';
    const hoverR=isHover?3:5;

    // Main cursor dot
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.arc(mx*scale,my*scale,hoverR*scale,0,Math.PI*2);
    ctx.fill();

    // Particles
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      p.x+=p.vx;p.y+=p.vy;
      p.vx*=.92;p.vy*=.92;
      p.life-=p.decay;
      if(p.life<=0){particles.splice(i,1);continue;}
      ctx.fillStyle=p.ink?'#ffffff':'#050505';
      ctx.globalAlpha=p.life;
      ctx.beginPath();
      ctx.arc(p.x*scale,p.y*scale,p.r*scale*p.life,0,Math.PI*2);
      ctx.fill();
      ctx.globalAlpha=1;
    }
    requestAnimationFrame(draw);
  }
  draw();

  // Hover detection
  // sobre las cajas que se vuelven negras al pasar, el punto se vuelve blanco
  document.querySelectorAll('.cx-layers a').forEach(el=>{
    el.addEventListener('mouseenter',()=>overDark=true);
    el.addEventListener('mouseleave',()=>overDark=false);
  });
  document.querySelectorAll('a,button,.gcard,.ac-th,.pcard').forEach(el=>{
    el.addEventListener('mouseenter',()=>isHover=true);
    el.addEventListener('mouseleave',()=>isHover=false);
  });
})();
