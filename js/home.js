// ═══════════════════════════════════════════
//  SIMBIOSIS · Inicio: respiración del isotipo y diagrama de concepto
// ═══════════════════════════════════════════
function startBreath(){
  const svg=document.getElementById('nav-iso-svg');
  if(!svg)return;
  const cc=svg.querySelectorAll('circle');
  if(!cc.length)return;
  const ph=[0,300,600],of=[{x:0,y:-1},{x:1.2,y:.6},{x:-.8,y:1.2}];
  function lp(){
    const t=Date.now();
    cc.forEach((c,i)=>{
      const p=(t+ph[i])/2400*Math.PI*2;
      c.style.transform=`translate(${(of[i].x*Math.sin(p)*3).toFixed(2)}px,${(of[i].y*Math.sin(p)*3).toFixed(2)}px)`;
    });
    requestAnimationFrame(lp);
  }lp();
}

// ── CONCEPT NODE CANVAS ──
function initConceptCanvas(){
  const c=document.getElementById('concept-canvas');
  if(!c)return;
  const ctx=c.getContext('2d');
  const dpr=window.devicePixelRatio||1;
  function sz(){
    const w=c.offsetWidth,h=c.offsetHeight||80;
    c.width=w*dpr;c.height=h*dpr;
    c.style.width=w+'px';c.style.height=h+'px';
  }
  sz();

  // 3 nodes: proportions matching isotipo A, A/φ, A/φ²
  const phi=1.618;
  const rA=10,rB=rA/phi,rC=rB/phi;
  // Base positions (relative 0-1)
  const nodes=[
    {bx:.16,by:.72,r:rA,label:'Pintura',px:0,py:0,ph:0},
    {bx:.84,by:.65,r:rB,label:'Música',px:0,py:0,ph:2.1},
    {bx:.5,by:.28,r:rC,label:'Visual 3D',px:0,py:0,ph:4.2},
  ];

  function draw(){
    const W=c.width,H=c.height;
    ctx.clearRect(0,0,W,H);
    const t=Date.now()/1000;

    // Animate node positions (gentle breathing)
    nodes.forEach((n,i)=>{
      const amp=3*dpr;
      n.px=n.bx*W+Math.sin(t*.7+n.ph)*amp;
      n.py=n.by*H+Math.cos(t*.55+n.ph*1.1)*amp;
    });

    // Connection lines
    ctx.strokeStyle='rgba(5,5,5,.18)';ctx.lineWidth=.8*dpr;
    for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
      ctx.beginPath();ctx.moveTo(nodes[i].px,nodes[i].py);
      ctx.lineTo(nodes[j].px,nodes[j].py);ctx.stroke();
    }

    // Nodes
    nodes.forEach(n=>{
      ctx.fillStyle='#050505';
      ctx.beginPath();ctx.arc(n.px,n.py,n.r*dpr,0,Math.PI*2);ctx.fill();
    });

    // Labels — positioned dynamically away from nodes
    const labelOff=[[0,20],[0,20],[0,-14]];
    ctx.fillStyle='#9B9B9B';
    ctx.font=`${7*dpr}px Dt,sans-serif`;
    ctx.textAlign='center';
    nodes.forEach((n,i)=>{
      ctx.fillText(n.label,n.px+labelOff[i][0]*dpr,n.py+labelOff[i][1]*dpr);
    });

    requestAnimationFrame(draw);
  }
  draw();
}
