// ═══════════════════════════════════════════
//  SIMBIOSIS · Motion de Proyecto y Proceso
// ═══════════════════════════════════════════
// Dos lenguajes distintos, cada uno con su sentido:
//
//  PROCESO (fondo negro) · partículas que salen del cuadro real.
//  Cada partícula lleva el color de su punto de la pintura (js/pm-paintings.js),
//  igual que el muestreo de color de los visuales en Cinema 4D. Las mismas
//  partículas recorren las siete fases de una colaboración y cada fase cambia
//  según la obra (Olas o Campo), porque cada colaboración se hace a medida.
//
//  PROYECTO (fondo blanco) · partículas finas, como en los motions del case,
//  que dibujan la obra, la tríada, el esqueleto 3D y la red.
//
// Canvas 2D, sin librerías. Solo dibuja cuando el canvas está en pantalla.

(function(){
  const TAU=Math.PI*2;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
  const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
  const frac=x=>x-Math.floor(x);
  const hash=(a,b)=>frac(Math.sin(a*127.1+b*311.7)*43758.5453);
  const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const mixc=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
  const REDUCED=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHITE=[245,242,238], INK=[5,5,5];
  const ISO=[{x:-.607,y:.597,r:.397},{x:.633,y:.253,r:.374},{x:-.33,y:-.646,r:.352}];

  // ─────────────────────────────────────────
  //  Base común: canvas, tamaño, texto mono
  // ─────────────────────────────────────────
  function Stage(canvas,ink){
    this.cv=canvas; this.g=canvas.getContext('2d'); this.ink=ink;
    this.t=0; this.last=0; this.stage=0; this.ts=-10; this.dur=1.7; this.from=null;
    // valores provisionales mientras la página está oculta (canvas sin tamaño)
    this.d=1; this.W=this.H=800; this.u=288; this.ex=this.ey=800/2/288; this.cache={};
    this.resize();
    if('ResizeObserver' in window) new ResizeObserver(()=>this.resize()).observe(canvas);
  }
  Stage.prototype.resize=function(){
    const r=this.cv.getBoundingClientRect();
    if(r.width<2||r.height<2)return;
    const d=Math.min(devicePixelRatio||1,2);
    this.d=d; this.W=Math.round(r.width*d); this.H=Math.round(r.height*d);
    if(this.cv.width!==this.W)this.cv.width=this.W;
    if(this.cv.height!==this.H)this.cv.height=this.H;
    this.u=Math.min(this.W,this.H)*.36;
    this.ex=this.W/2/this.u; this.ey=this.H/2/this.u;
    this.cache={};
  };
  Stage.prototype.run=function(){
    const loop=now=>{
      requestAnimationFrame(loop);
      const dt=Math.min(.05,(now-(this.last||now))/1000); this.last=now;
      const r=this.cv.getBoundingClientRect();
      if(!this.cv.offsetParent||r.bottom<0||r.top>innerHeight)return;
      if(this.cv.width<2||Math.abs(r.width*this.d-this.W)>2)this.resize();
      this.t+=REDUCED?dt*.25:dt;
      this.draw();
    };
    requestAnimationFrame(loop);
  };
  Stage.prototype.X=function(x){return this.W/2+x*this.u;};
  Stage.prototype.Y=function(y){return this.H/2+y*this.u;};
  Stage.prototype.txt=function(s,x,y,k,opt){
    if(k<=.01)return;
    opt=opt||{};
    const g=this.g,d=this.d,sz=(opt.size||9)*d;
    g.save();
    g.font=sz+'px Dm, monospace';
    if('letterSpacing' in g)g.letterSpacing=(opt.ls==null?.16:opt.ls)*sz+'px';
    g.textAlign=opt.align||'left'; g.textBaseline=opt.base||'alphabetic';
    const c=opt.c||this.ink;
    g.fillStyle='rgba('+(c[0]|0)+','+(c[1]|0)+','+(c[2]|0)+','+(k*(opt.a==null?.5:opt.a)).toFixed(3)+')';
    g.fillText(s,x,y);
    g.restore();
  };
  // aparición de las etiquetas de la fase activa
  Stage.prototype.k=function(stage,delay){
    if(this.stage!==stage)return 0;
    return REDUCED?1:ss(.6+(delay||0),1.6+(delay||0),this.t-this.ts+(this.from?0:3));
  };
  Stage.prototype.narrow=function(){return this.W/this.d<480;};

  // ═════════════════════════════════════════
  //  PROCESO
  // ═════════════════════════════════════════
  const N=2304;
  const WORK={
    olas:{
      words:['calma','inmensidad','un espacio de quietud\nen el que cabe todo'],
      pal:['#e4f3fc','#61a6d1','#0d275e'], accent:'#61a6d1'
    },
    campo:{
      words:['nació de un sueño','una figura sola\nen un campo abierto','nostalgia\ny paz difusa'],
      pal:['#b0cd87','#69af63','#276233'], accent:'#69af63'
    }
  };
  // prepara, para cada obra, el color y la celda de cada partícula
  function prepPaint(name){
    const src=window.PM_PAINT&&PM_PAINT[name];
    const out={cols:1,rows:1,cx:[],cy:[],col:[],lum:[],rank:[],fig:[],gi:[],nG:0,fb:null};
    if(!src)return out;
    out.cols=src.c; out.rows=src.r;
    const cells=src.c*src.r;
    for(let i=0;i<N;i++){
      const cell=Math.min(cells-1,Math.floor(i*cells/N));
      const c=src.c, x=cell%c, y=(cell/c)|0;
      const h=src.px.substr(cell*6,6);
      const rgb=[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];
      out.cx.push((x+.5)/src.c); out.cy.push((y+.5)/src.r);
      out.col.push(rgb); out.lum.push((.299*rgb[0]+.587*rgb[1]+.114*rgb[2])/255);
      // en Campo: lo que no es verde (figura y sombra) se separa de la hierba
      const green=rgb[1]>rgb[0]*1.18&&rgb[1]>rgb[2]*1.08&&rgb[1]>40;
      out.fig.push(name==='campo'&&!green);
    }
    const idx=[...Array(N).keys()].sort((a,b)=>out.lum[a]-out.lum[b]);
    idx.forEach((i,r)=>out.rank[i]=r/(N-1));
    let g=0; for(let i=0;i<N;i++){ if(!out.fig[i])out.gi[i]=g++; else out.gi[i]=-1; }
    out.nG=g;
    if(name==='campo'){
      const xs=[],ys=[];
      for(let i=0;i<N;i++)if(out.fig[i]&&out.cy[i]>.35){xs.push(out.cx[i]);ys.push(out.cy[i]);}
      xs.sort((a,b)=>a-b); ys.sort((a,b)=>a-b);
      const q=(a,p)=>a[Math.floor(clamp(p,0,1)*(a.length-1))]||.5;
      out.fb={x0:q(xs,.02),x1:q(xs,.98),y0:q(ys,.01),y1:q(ys,.99)};
      // las manchas verdes muy claras dentro de la figura siguen siendo figura
      for(let i=0;i<N;i++){
        if(!out.fig[i])continue;
        if(out.cx[i]<out.fb.x0-.02||out.cx[i]>out.fb.x1+.02||out.cy[i]<out.fb.y0-.02){out.fig[i]=false;}
      }
      g=0; for(let i=0;i<N;i++){ if(!out.fig[i])out.gi[i]=g++; else out.gi[i]=-1; } out.nG=g;
    }
    return out;
  }

  function Proc(canvas){
    Stage.call(this,canvas,WHITE);
    this.work='olas';
    this.PD={olas:prepPaint('olas'),campo:prepPaint('campo')};
    this.P=[];
    for(let i=0;i<N;i++)this.P.push({r1:Math.random(),r2:Math.random(),r3:Math.random(),r4:Math.random(),
      x:0,y:0,s:1,a:0,c:WHITE,sz:.8+Math.pow(Math.random(),2)*.9});
    this.o={x:0,y:0,s:1,a:1,c:null};
    for(let i=0;i<N;i++){const p=this.P[i];this.shape(0,i,p,0,this.o);Object.assign(p,{x:this.o.x,y:this.o.y,s:this.o.s,a:this.o.a,c:this.o.c||WHITE});}
    this.run();
  }
  Proc.prototype=Object.create(Stage.prototype);
  Proc.prototype.snap=function(){this.from=this.P.map(p=>({x:p.x,y:p.y,s:p.s,a:p.a,c:p.c}));this.ts=this.t;};
  Proc.prototype.go=function(k){ if(k===this.stage)return; this.snap(); this.stage=k; };
  Proc.prototype.setWork=function(w){ if(w===this.work||!WORK[w])return; this.snap(); this.work=w; };
  Proc.prototype.shape=function(k,i,p,t,o){
    o.s=1;o.a=1;o.c=null;
    PROC[k].call(this,i,p,t,o,this.PD[this.work],WORK[this.work]);
  };
  // tamaño del cuadro en pantalla
  Proc.prototype.paintBox=function(pd,maxH,maxW){
    const asp=pd.cols/pd.rows;
    let h=Math.min(maxH,this.ey*.78), w=h*asp;
    if(w>Math.min(maxW||9,this.ex*.86)){w=Math.min(maxW||9,this.ex*.86);h=w/asp;}
    return {w:w*2,h:h*2};
  };
  // radio (px CSS) para que los puntos de una retícula casi se toquen
  Proc.prototype.cellR=function(spacing,k){ return spacing*this.u/this.d*(k||.42); };
  // puntos de una frase: se dibuja en un canvas oculto y se leen sus píxeles
  Proc.prototype.textPts=function(str){
    const key=str+'|'+this.W+'x'+this.H;
    if(this.cache[key])return this.cache[key];
    const W=this.W,H=this.H,c=document.createElement('canvas');c.width=W;c.height=H;
    const g=c.getContext('2d'), lines=str.split('\n');
    let fs=this.u*.36;
    const fit=()=>{g.font='500 '+fs+'px Dt, sans-serif';return Math.max(...lines.map(l=>g.measureText(l).width));};
    while((fit()>W*.8||fs*lines.length*1.08>H*.5)&&fs>8)fs*=.92;
    g.fillStyle='#fff'; g.textAlign='center'; g.textBaseline='middle';
    if('letterSpacing' in g)g.letterSpacing=(-.02*fs)+'px';
    lines.forEach((l,j)=>g.fillText(l,W/2,H/2+(j-(lines.length-1)/2)*fs*1.06));
    const data=g.getImageData(0,0,W,H).data, pts=[], st=Math.max(1,Math.round(fs/38));
    for(let y=0;y<H;y+=st)for(let x=0;x<W;x+=st)if(data[(y*W+x)*4+3]>140)pts.push([(x-W/2)/this.u,(y-H/2)/this.u]);
    // orden aleatorio estable, para que cada partícula tenga su sitio en la letra
    for(let i=pts.length-1;i>0;i--){const j=Math.floor(hash(i,7)*(i+1));[pts[i],pts[j]]=[pts[j],pts[i]];}
    const out=[];
    for(let i=0;i<N;i++){const q=pts[i%Math.max(1,pts.length)]||[0,0];out.push([q[0]+(i>=pts.length?(hash(i,3)-.5)*.01:0),q[1]]);}
    this.cache[key]=out; return out;
  };

  Proc.prototype.draw=function(){
    const g=this.g,W=this.W,H=this.H,u=this.u,t=this.t,o=this.o;
    g.fillStyle='#050505'; g.fillRect(0,0,W,H);
    const cx=W/2, cy=H/2, el=t-this.ts, trans=this.from&&el<this.dur+.7, dsz=this.d;
    for(let i=0;i<N;i++){
      const p=this.P[i];
      this.shape(this.stage,i,p,t,o);
      let x=o.x,y=o.y,s=o.s,a=o.a,c=o.c||WHITE;
      if(trans){
        const f=this.from[i];
        const b=REDUCED?1:ease(clamp((el-p.r1*.6)/this.dur,0,1));
        if(b<1){
          const dx=x-f.x,dy=y-f.y, bend=Math.sin(b*Math.PI)*(p.r2-.5)*.45;
          x=f.x+dx*b-dy*bend; y=f.y+dy*b+dx*bend;
          s=f.s+(s-f.s)*b; a=f.a+(a-f.a)*b; c=mixc(f.c,c,b);
        }
      }
      x+=Math.sin(t*.4+p.r2*TAU)*.004; y+=Math.cos(t*.35+p.r3*TAU)*.004;
      p.x=x;p.y=y;p.s=s;p.a=a;p.c=c;
      const X=cx+x*u,Y=cy+y*u,R=p.sz*s*dsz;
      p.X=X;p.Y=Y;
      if(a<=.01)continue;
      if(X<-R||X>W+R||Y<-R||Y>H+R)continue;
      g.fillStyle='rgba('+(c[0]|0)+','+(c[1]|0)+','+(c[2]|0)+','+Math.min(1,a).toFixed(3)+')';
      g.beginPath(); g.arc(X,Y,R,0,TAU); g.fill();
    }
    if(this.stage===4&&this.work==='campo')this.stems(g);
    procLabels.call(this,g,t);
  };
  // en Campo, cada tallo se une con una línea fina: la hierba de Pelo de Cinema 4D
  Proc.prototype.stems=function(g){
    const pd=this.PD.campo, k=this.k(4,.2); if(k<=0)return;
    if(!pd.stems){ pd.stems=[]; for(let i=0;i<N;i++){ if(pd.gi[i]<0)continue; const s=Math.floor(pd.gi[i]/6); (pd.stems[s]=pd.stems[s]||[]).push(i);} }
    g.lineWidth=this.d*.8;
    pd.stems.forEach(st=>{
      if(!st||st.length<6)return;
      const c=pd.col[st[0]], a=this.P[st[0]].a*.55*k;
      g.strokeStyle='rgba('+c[0]+','+c[1]+','+c[2]+','+a.toFixed(3)+')';
      g.beginPath(); st.forEach((i,j)=>{const p=this.P[i]; g[j?'lineTo':'moveTo'](p.X,p.Y);}); g.stroke();
    });
  };

  const PROC=[
    // 01 · La conversación: antes de abrir ningún software, las palabras de la artista
    function(i,p,t,o,pd,wk){
      const T=4.8, lt=Math.max(0,t-this.ts-(this.from?.6:0));
      const n=Math.floor(lt/T), f=lt-n*T;
      const A=this.textPts(wk.words[n%3]), B=this.textPts(wk.words[(n+1)%3]);
      const b=ease(clamp((f-(T-1.6)-p.r1*.35)/1.25,0,1));
      const a=A[i],q=B[i], dx=q[0]-a[0], dy=q[1]-a[1], bend=Math.sin(b*Math.PI)*(p.r2-.5)*.35;
      o.x=a[0]+dx*b-dy*bend; o.y=a[1]+dy*b+dx*bend;
      o.a=.55+.45*p.r3; o.s=Math.min(1.1,this.cellR(.012,.5))/p.sz; o.c=WHITE;
    },
    // 02 · El cuadro en partículas: cada una con el color exacto de su punto
    function(i,p,t,o,pd){
      const B=this.paintBox(pd,1.05);
      o.x=(pd.cx[i]-.5)*B.w; o.y=(pd.cy[i]-.5)*B.h;
      // suspendido en el aire: una respiración muy leve en profundidad
      const z=Math.sin(t*.5+pd.cx[i]*3+pd.cy[i]*2)*.5+.5;
      o.y+=(z-.5)*.012; o.s=this.cellR(B.w/pd.cols,.44)*(.94+.12*z)/p.sz; o.a=1; o.c=pd.col[i];
    },
    // 03 · Colores adaptativos: los tonos predominantes se extraen de la obra
    function(i,p,t,o,pd,wk){
      const r=pd.rank[i], k=Math.min(2,Math.floor((1-r)*3)); // 0 = claro
      const L=Math.min(this.ex*.86,1.35), gap=.07, bw=(2*L-2*gap)/3, bh=Math.min(1.5,this.ey*1.3);
      const local=((1-r)*3)-k; // 0..1 dentro de su franja
      const per=Math.ceil(N/3), j=Math.floor(local*per);
      const cols=Math.max(6,Math.round(Math.sqrt(per*bw/bh))), rows=Math.ceil(per/cols);
      const c=j%cols, rr=Math.floor(j/cols);
      o.x=-L+k*(bw+gap)+(c+.5)/cols*bw; o.y=-bh/2-.08+(rr+.5)/rows*bh;
      o.c=mixc(pd.col[i],hex(wk.pal[k]),.55); o.s=this.cellR(bw/cols,.4)/p.sz; o.a=1;
    },
    // 04 · Composición musical: distinta en cada obra
    function(i,p,t,o,pd){
      const L=Math.min(this.ex*.88,1.55), q=i/N;
      o.c=pd.col[i];
      if(this.work==='olas'){
        if(q<.42){ // automatización de volumen del mar: sube con cada ola
          const f=q/.42, x=-L+f*2*L, w=x/L*2.1+t*.32;
          const v=Math.pow(.5+.5*Math.sin(w*TAU*.5),3.2);
          o.x=x; o.y=-.2-v*.58; o.a=.95; o.s=.9; o.c=mixc(pd.col[i],WHITE,.35);
        }else if(q<.84){ // pads de ataque lento: las notas emergen poco a poco
          const j=i-Math.floor(N*.42), row=j%3, f=(j/3)/(N*.42/3);
          const x=-L+f*2*L, off=[.0,.41,.77][row], len=[1.25,1.0,1.45][row];
          const loc=frac((x/(2*L)*2.2+t*.09+off));
          const on=loc<.72, env=on?ss(0,.42,loc)*(1-ss(.62,.72,loc)):0;
          o.x=x; o.y=.2+row*.19+(p.r3-.5)*.02; o.a=.06+.9*env; o.s=.85; void len;
        }else{ // contrabajo: grave, largo, con peso
          const f=(i-N*.84)/(N*.16), x=-L+f*2*L;
          const sw=.5+.5*Math.sin(x*1.1+t*.4);
          o.x=x; o.y=.86+(p.r3-.5)*(.03+.05*sw); o.a=.35+.6*sw; o.s=1.1;
        }
      }else{
        if(q<.56){ // Rhodes y piano de cola, fragmentados con Beat Breaker
          const row=i%2, j=(i/2)|0, per=Math.floor(N*.28), f=j/per;
          const slots=16, sw=2*L/slots, s=Math.min(slots-1,Math.floor(f*slots)), loc=f*slots-s;
          const tick=Math.floor(t*2.4+row*.5);
          const hv=hash(s+row*31,tick), on=hv>.38;
          const rep=hash(s,tick+99)>.78?-sw:0; // un fragmento se repite antes de completarse
          o.x=-L+(s+loc*.82)*sw+rep; o.y=(row?.06:-.3)+((j%3)-1)*.028;
          o.a=on?.92:.07; o.s=.9;
        }else{ // guitarra con delay: notas sueltas que flotan y se disuelven
          const j=i-Math.floor(N*.56), notes=8, echoes=5, per=Math.floor((N*.44)/(notes*echoes));
          const nId=j%notes, e=Math.floor(j/notes)%echoes;
          const nx=frac(nId*.383+t*.035)*2*L-L, ny=.42+hash(nId,4)*.42+Math.sin(t*.5+nId)*.03;
          const ang=hash(j,1)*TAU, rad=Math.sqrt(hash(j,2))*.035;
          o.x=nx+e*.2+Math.cos(ang)*rad; o.y=ny+e*.012+Math.sin(ang)*rad;
          o.a=.9*Math.pow(.55,e)*ss(-L,-L+.2,o.x)*(1-ss(L-.2,L,o.x)); o.s=.85; void per;
        }
      }
    },
    // 05 · Visual 3D hecho a mano: Houdini + Cinema 4D (Olas) · Pelo de C4D (Campo)
    function(i,p,t,o,pd){
      if(this.work==='olas'){
        // el cuadro proyectado sobre el agua (TriPlanar) en un mar en perspectiva
        const x=pd.cx[i]-.5, z=1-pd.cy[i], d=1+z*3.3;
        const h=.16*Math.sin(z*11-t*.9+x*1.5)+.08*Math.sin(x*6.5+t*.7+z*3)+.04*Math.sin(x*13-t*1.3+z*7);
        o.x=x*6.2/d; o.y=-.62+(1.5-h)/d;
        o.s=Math.min(2.6,this.cellR(6.2/pd.cols,.3)/Math.pow(d,1.15))/p.sz; o.a=.3+.7/d;
        o.c=mixc(pd.col[i],WHITE,ss(.12,.22,h)*.55);
      }else if(!pd.fig[i]){
        // tallos de hierba: seis partículas por tallo, movidas por viento y turbulencia
        const PS=6, gi=pd.gi[i], G=Math.floor(pd.nG/PS), s=Math.min(G-1,Math.floor(gi/PS)), kk=(gi%PS)/(PS-1);
        const sx=frac(s*.618034+.11), sz=Math.pow((s+.5)/G,.75), d=1+sz*3.2;
        const X=(sx-.5)*5, ground=-.62+1.5/d, hs=(.3+.26*hash(s,9))/Math.pow(d,.9);
        const wind=Math.sin(t*.75+X*.5+sz*4)*.7+Math.sin(t*1.7+X*2.1)*.3;
        o.x=X/d+wind*kk*kk*.1/d; o.y=ground-hs*kk;
        o.s=(.7+.6/d)/p.sz; o.a=(.35+.65/d)*(.6+.4*kk); o.c=pd.col[i];
      }else{
        // la figura, recortada del propio cuadro, de pie en el campo
        const fb=pd.fb, rx=(pd.cx[i]-fb.x0)/(fb.x1-fb.x0)-.5, ry=(pd.cy[i]-fb.y0)/(fb.y1-fb.y0);
        const d=2.1, ground=-.62+1.5/d, Hf=.6;
        o.x=.32+rx*Hf*(fb.x1-fb.x0)/(fb.y1-fb.y0)*1.25+Math.sin(t*.6+ry*2)*.004*ry;
        o.y=ground-Hf+ry*Hf+.02; o.s=this.cellR(Hf/((fb.y1-fb.y0)*pd.rows),.5)/p.sz; o.a=1; o.c=pd.col[i];
      }
    },
    // 06 · Plataforma y Lab: la pintura como nube navegable que escucha la música
    function(i,p,t,o,pd){
      const B=this.paintBox(pd,.95);
      let x=(pd.cx[i]-.5)*B.w, y=(pd.cy[i]-.5)*B.h, z=(pd.lum[i]-.5)*.7+(p.r4-.5)*.12;
      const beat=.5+.5*Math.sin(t*1.25), breath=1+.035*beat*(.4+pd.lum[i]);
      x*=breath; y*=breath; z*=1+.4*beat;
      const ay=Math.sin(t*.22)*.62, ax=.22+Math.sin(t*.17)*.08;
      const x1=x*Math.cos(ay)+z*Math.sin(ay), z1=-x*Math.sin(ay)+z*Math.cos(ay);
      const y1=y*Math.cos(ax)-z1*Math.sin(ax), z2=y*Math.sin(ax)+z1*Math.cos(ax);
      const per=2.6/(2.6+z2);
      o.x=x1*per; o.y=y1*per; o.s=this.cellR(B.w/pd.cols,.34)*per/p.sz; o.a=.45+.55*per*per; o.c=pd.col[i];
    },
    // 07 · Kit físico: cuadro original, vinilo 7", CD con fanzine y tarjeta
    function(i,p,t,o,pd,wk){
      const S=Math.min(1,this.ex/1.42,this.ey/1.12), cxs=pd.cx[i], cys=pd.cy[i];
      const ci=Math.round(cxs*pd.cols-.5), ri=Math.round(cys*pd.rows-.5);
      if((ci+ri)%2===0){ // el cuadro: la mitad de las partículas, en su sitio
        const asp=pd.cols/pd.rows, h=.95*S, w=h*asp;
        o.x=(-.62*S)+(cxs-.5)*w; o.y=(-.32*S)+(cys-.5)*h; o.c=pd.col[i]; o.s=this.cellR(h/pd.rows,.62)/p.sz; o.a=1;
        return;
      }
      const q=hash(i,5);
      if(q<.5){ // vinilo con surcos y etiqueta en el color de la obra
        const rr=.07+Math.sqrt(hash(i,6))*.4, th=hash(i,8)*TAU+t*.35;
        o.x=(.66+Math.cos(th)*rr)*S; o.y=(-.32+Math.sin(th)*rr)*S;
        o.c=rr<.15?hex(wk.accent):[150,150,156]; o.a=rr<.15?.95:.45+.45*((rr*40)%1>.5?1:0); o.s=1.25/p.sz;
      }else if(q<.78){ // CD
        const rr=.07+Math.sqrt(hash(i,6))*.22, th=hash(i,8)*TAU+t*.5;
        o.x=(-.62+Math.cos(th)*rr)*S; o.y=(.74+Math.sin(th)*rr)*S;
        o.c=mixc([200,200,204],pd.col[i],.25); o.a=.6; o.s=1/p.sz;
      }else{ // tarjeta con el isotipo
        const j=Math.floor(hash(i,9)*1000);
        const w=.72*S,h=.46*S, X0=.66*S, Y0=.74*S;
        if(j<620){ const per=2*(w+h), dd=hash(i,10)*per;
          if(dd<w){o.x=X0-w/2+dd;o.y=Y0-h/2;} else if(dd<w+h){o.x=X0+w/2;o.y=Y0-h/2+(dd-w);}
          else if(dd<2*w+h){o.x=X0+w/2-(dd-w-h);o.y=Y0+h/2;} else{o.x=X0-w/2;o.y=Y0+h/2-(dd-2*w-h);}
          o.a=.5; o.s=.6;
        }else{ const C=ISO[j%3], kk=.1*S, rr=Math.sqrt(hash(i,11))*C.r*kk, th=hash(i,12)*TAU;
          o.x=X0+C.x*kk+Math.cos(th)*rr; o.y=Y0+C.y*kk+Math.sin(th)*rr; o.a=.95; o.s=.7;
        }
        o.c=WHITE;
      }
    }
  ];
  const PROC_NAMES=['Conversación','Muestreo de color','Colores adaptativos','Composición','Visual 3D','Plataforma y Lab','Kit físico'];
  function procLabels(g,t){
    const d=this.d,pad=22*d,H=this.H,s=this.stage,wk=WORK[this.work],nar=this.narrow();
    this.txt(String(s+1).padStart(2,'0')+' / 07',pad,pad+8*d,1,{a:.42});
    this.txt(PROC_NAMES[s].toUpperCase(),pad+64*d,pad+8*d,this.k(s,-.4),{a:.42});
    const foot=(str,k)=>this.txt(str,pad,H-pad,k,{a:.34});
    const k0=this.k(0); if(k0)foot(nar?'LAS PALABRAS DE LA ARTISTA':'LO QUE LA ARTISTA QUIERE QUE EXPRESE SU CUADRO',k0);
    const k1=this.k(1); if(k1)foot(nar?'UN PUNTO, UN COLOR':'CADA PARTÍCULA HEREDA EL COLOR EXACTO DE SU PUNTO',k1);
    const k2=this.k(2);
    if(k2){
      const L=Math.min(this.ex*.86,1.35), gap=.07, bw=(2*L-2*gap)/3, bh=Math.min(1.5,this.ey*1.3);
      wk.pal.forEach((h,k)=>this.txt(h.toUpperCase(),this.X(-L+k*(bw+gap)),this.Y(bh/2-.08+.12),k2,{a:.55}));
      foot(nar?'LA PALETA ES DE LA OBRA':'LA PALETA PERTENECE A LA OBRA, NO AL SISTEMA',k2);
    }
    const k3=this.k(3);
    if(k3){
      const L=Math.min(this.ex*.88,1.55);
      if(this.work==='olas'){
        this.txt('VOLUMEN · GRABACIONES DE OCÉANO',this.X(-L),this.Y(-.9),k3,{a:.45});
        this.txt('PADS · ATAQUE LENTO',this.X(-L),this.Y(.11),k3,{a:.45});
        this.txt('CONTRABAJO',this.X(-L),this.Y(.76),k3,{a:.45});
      }else{
        this.txt('RHODES · BEAT BREAKER',this.X(-L),this.Y(-.4),k3,{a:.45});
        this.txt('PIANO DE COLA',this.X(-L),this.Y(-.05),k3,{a:.45});
        this.txt('GUITARRA · DELAY',this.X(-L),this.Y(.34),k3,{a:.45});
      }
      foot('LOGIC PRO X',k3);
    }
    const k4=this.k(4);
    if(k4)foot(this.work==='olas'?(nar?'HOUDINI · C4D · REDSHIFT':'ESQUEMA · OLEAJE EN HOUDINI, ESCENA EN CINEMA 4D, RENDER EN REDSHIFT')
                               :(nar?'PELO DE C4D · REDSHIFT':'ESQUEMA · HIERBA CON EL SISTEMA DE PELO DE CINEMA 4D, RENDER EN REDSHIFT'),k4);
    const k5=this.k(5); if(k5)foot(nar?'THREE.JS · WEB AUDIO':'THREE.JS · WEB AUDIO API · REACCIONA EN TIEMPO REAL',k5);
    const k6=this.k(6);
    if(k6){
      const S=Math.min(1,this.ex/1.42,this.ey/1.12), o={a:.5,align:'center'};
      this.txt('CUADRO ORIGINAL',this.X(-.62*S),this.Y(.24*S),k6,o);
      this.txt('VINILO 7"',this.X(.66*S),this.Y(.24*S),k6,o);
      this.txt('CD + FANZINE',this.X(-.62*S),this.Y(1.12*S),k6,o);
      this.txt('TARJETA',this.X(.66*S),this.Y(1.12*S),k6,o);
    }
  }

  // ═════════════════════════════════════════
  //  PROYECTO · nodos y conexiones
  // ═════════════════════════════════════════
  const M=46;
  // la red: cada nodo nuevo cierra un triángulo con una arista existente
  function buildNet(){
    const pts=[[0,0],[.34,-.08],[.12,.3]], edges=[[0,1],[1,2],[2,0]], tris=[[0,1,2]];
    let seed=3;
    const rnd=()=>frac(Math.sin(seed++*91.7)*43758.5);
    while(pts.length<M){
      let best=null,bs=-1;
      for(let tr=0;tr<14;tr++){
        const e=edges[Math.floor(rnd()*edges.length)], a=pts[e[0]], b=pts[e[1]];
        const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
        let nx=-(b[1]-a[1]), ny=b[0]-a[0]; const nl=Math.hypot(nx,ny)||1; nx/=nl; ny/=nl;
        if(nx*mx+ny*my<0){nx=-nx;ny=-ny;}
        const dist=.26+rnd()*.12, q=[mx+nx*dist+(rnd()-.5)*.08, my+ny*dist+(rnd()-.5)*.08];
        let dmin=9; pts.forEach(pp=>dmin=Math.min(dmin,Math.hypot(pp[0]-q[0],pp[1]-q[1])));
        const sc=dmin-Math.hypot(q[0],q[1])*.12;
        if(sc>bs){bs=sc;best={q,e};}
      }
      const k=pts.length; pts.push(best.q); edges.push([best.e[0],k],[best.e[1],k]); tris.push([best.e[0],best.e[1],k]);
    }
    // centrar y normalizar
    let x0=9,x1=-9,y0=9,y1=-9; pts.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);});
    const cx=(x0+x1)/2,cy=(y0+y1)/2,sc=2/Math.max(x1-x0,y1-y0);
    return {pts:pts.map(p=>[(p[0]-cx)*sc,(p[1]-cy)*sc]),edges,tris};
  }
  const NET=buildNet();
  const TETRA=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(v=>v.map(c=>c/Math.sqrt(3)));

  // Partículas finas, como en los motions del case: muchas y muy pequeñas
  const NP=innerWidth<700?2600:4800;
  function Proj(canvas){
    Stage.call(this,canvas,INK);
    this.P=[];
    for(let i=0;i<NP;i++)this.P.push({r1:Math.random(),r2:Math.random(),r3:Math.random(),r4:Math.random(),r5:Math.random(),
      x:0,y:0,s:1,a:0,sz:.55+Math.pow(Math.random(),3)*1.1});
    this.o={x:0,y:0,s:1,a:1};
    for(let i=0;i<NP;i++){const p=this.P[i];this.shape(0,i,p,0,this.o);Object.assign(p,{x:this.o.x,y:this.o.y,s:this.o.s,a:this.o.a});}
    this.run();
  }
  Proj.prototype=Object.create(Stage.prototype);
  Proj.prototype.shape=function(k,i,p,t,o){o.s=1;o.a=1;PROJ[k].call(this,i,p,t,o,i/NP);};
  Proj.prototype.go=function(k){
    if(k===this.stage)return;
    this.from=this.P.map(p=>({x:p.x,y:p.y,s:p.s,a:p.a}));
    this.stage=k; this.ts=this.t;
  };
  Proj.prototype.netVis=function(t){ return Math.min(M,3+Math.floor(Math.max(0,t-this.ts-.9)/.55)); };
  // posición de los nodos del esqueleto 3D
  Proj.prototype.tetra=function(k,t){
    const v=TETRA[k], ay=t*.28, ax=.42;
    const x=v[0]*Math.cos(ay)+v[2]*Math.sin(ay), z=-v[0]*Math.sin(ay)+v[2]*Math.cos(ay);
    const y=v[1]*Math.cos(ax)-z*Math.sin(ax), z2=v[1]*Math.sin(ax)+z*Math.cos(ax);
    const R=Math.min(1.05,this.ex*.75,this.ey*.75), per=3/(3+z2);
    return {x:x*R*per,y:y*R*per,per};
  };
  Proj.prototype.dust=function(p,o,k){
    o.x=(p.r1*2-1)*this.ex*1.05+Math.sin(this.t*.05+p.r2*TAU)*.03;
    o.y=(p.r2*2-1)*this.ey*1.05+Math.cos(this.t*.045+p.r3*TAU)*.03;
    o.a=(.06+.12*p.r5)*(k==null?1:k); o.s=.8;
  };
  // disco denso de partículas (un nodo)
  Proj.prototype.disc=function(p,o,cx,cy,R,rot){
    const rr=R*Math.pow(p.r3,.6), th=p.r4*TAU+this.t*(rot||0);
    o.x=cx+Math.cos(th)*rr; o.y=cy+Math.sin(th)*rr;
  };
  // una línea hecha de partículas, que fluye despacio
  Proj.prototype.seg=function(p,o,a,b,f,jit){
    const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, j=(p.r3-.5)*(jit||.006);
    o.x=a[0]+dx*f-dy/l*j; o.y=a[1]+dy*f+dx/l*j;
  };
  Proj.prototype.draw=function(){
    const g=this.g,W=this.W,H=this.H,u=this.u,t=this.t,o=this.o,d=this.d;
    g.fillStyle='#ffffff'; g.fillRect(0,0,W,H);
    const cx=W/2, cy=H/2, el=t-this.ts, trans=this.from&&el<this.dur+.7;
    for(let i=0;i<NP;i++){
      const p=this.P[i];
      this.shape(this.stage,i,p,t,o);
      let x=o.x,y=o.y,s=o.s,a=o.a;
      if(trans){
        const f=this.from[i], b=REDUCED?1:ease(clamp((el-p.r1*.6)/this.dur,0,1));
        if(b<1){
          const dx=x-f.x,dy=y-f.y, bend=Math.sin(b*Math.PI)*(p.r2-.5)*.5;
          x=f.x+dx*b-dy*bend; y=f.y+dy*b+dx*bend; s=f.s+(s-f.s)*b; a=f.a+(a-f.a)*b;
        }
      }
      p.x=x;p.y=y;p.s=s;p.a=a;
      if(a<=.01)continue;
      const X=cx+x*u,Y=cy+y*u,R=p.sz*s*d*.62;
      if(X<-2||X>W+2||Y<-2||Y>H+2)continue;
      g.fillStyle='rgba(5,5,5,'+Math.min(1,a).toFixed(3)+')';
      g.beginPath(); g.arc(X,Y,R,0,TAU); g.fill();
    }
    projLabels.call(this,g,t);
  };
  const PROJ=[
    // 00 · La pregunta: una marea de partículas que pasa por un solo nodo, la obra
    function(i,p,t,o,q){
      if(q<.12){ this.disc(p,o,0,0,.085,.05); o.a=.85; return; }
      if(q<.86){
        const ex=this.ex, f=frac(p.r1+t*.02*(.7+.6*p.r2)), X=(-1.15+2.3*f)*ex, ax=Math.abs(X);
        const y0=Math.sin(X*1.4+t*.25)*.3*Math.min(1,ax*1.1);
        const spread=.012+.17*ss(.06,1,ax);
        o.x=X; o.y=y0+(p.r3+p.r4-1)*spread*1.3;
        o.a=(.22+.5*p.r5)*ss(0,.12,f)*(1-ss(.88,1,f)); o.s=.9; return;
      }
      this.dust(p,o);
    },
    // 01 · Por qué nace: muchos cuadros, casi todos guardados (solo el marco)
    function(i,p,t,o,q){
      if(q<.84){
        const C=this.narrow()?4:6, R=3, n=C*R, k=i%n, c=k%C, r=(k/C)|0;
        const gx=Math.min(this.ex*.84,1.5), sz=Math.min((2*gx)/C*.68,.36), gy=sz*1.62;
        const x=-gx+(c+.5)/C*2*gx, y=(r-1)*gy;
        const lit=[2,7,15].indexOf(k)>=0;
        // un cuadro se apaga y otro se enciende, despacio: obra que se muestra y obra que se guarda
        const cyc=.5+.5*Math.sin(t*.3+k*2.1), blink=(k===10||k===4)?cyc:0;
        if(p.r5<.42){ // marco
          const per=4*sz, dd=p.r3*per, h=sz/2;
          if(dd<sz){o.x=x-h+dd;o.y=y-h;} else if(dd<2*sz){o.x=x+h;o.y=y-h+(dd-sz);}
          else if(dd<3*sz){o.x=x+h-(dd-2*sz);o.y=y+h;} else{o.x=x-h;o.y=y+h-(dd-3*sz);}
          o.a=lit?.95:.55+.35*blink; o.s=.9;
        }else{ // superficie pintada
          o.x=x+(p.r3-.5)*sz*.96; o.y=y+(p.r4-.5)*sz*.96;
          o.a=lit?.55+.35*p.r1:(.025+.5*blink*p.r1); o.s=.9;
        }
        return;
      }
      this.dust(p,o);
    },
    // 02 · Qué es: pintura, música y diseño gráfico, en relación
    function(i,p,t,o,q){
      const sc=Math.min(1,this.ex*.72,this.ey*.72), P=ISO.map(C=>[C.x*sc,C.y*sc]);
      if(q<.39){ const k=i%3, C=ISO[k]; this.disc(p,o,P[k][0],P[k][1],C.r*.32*sc,.04); o.a=.88; return; }
      if(q<.75){
        const e=i%3, dir=(i>>2)%2?1:-1, f=frac(p.r1+t*.045*dir);
        this.seg(p,o,P[e],P[(e+1)%3],f,.01); o.a=.5*Math.pow(Math.sin(f*Math.PI),.3); o.s=.8; return;
      }
      if(q<.9){
        let a=p.r3,b=p.r4; if(a+b>1){a=1-a;b=1-b;}
        o.x=P[0][0]+(P[1][0]-P[0][0])*a+(P[2][0]-P[0][0])*b;
        o.y=P[0][1]+(P[1][1]-P[0][1])*a+(P[2][1]-P[0][1])*b;
        o.a=.16*this.k(2,1); o.s=.75; return;
      }
      this.dust(p,o);
    },
    // 03 · Un universo propio para cada cuadro: el esqueleto 3D, hecho de partículas
    function(i,p,t,o,q){
      const V=[0,1,2,3].map(k=>this.tetra(k,t)), na=V.map(v=>.35+.65*(v.per-.6)*1.3);
      if(q<.16){ // la obra: una esfera densa en el centro
        const z=p.r3*2-1, rr=Math.sqrt(1-z*z), th=p.r4*TAU+t*.28, R=.1;
        const x=Math.cos(th)*rr, zz=Math.sin(th)*rr, y=z*Math.cos(.42)-zz*Math.sin(.42), z2=z*Math.sin(.42)+zz*Math.cos(.42);
        const fill=Math.pow(p.r5,.35); o.x=x*R*fill; o.y=y*R*fill; o.a=.75+.25*(.5-z2*.5); o.s=1; return;
      }
      if(q<.3){ const k=i%4, v=V[k]; this.disc(p,o,v.x,v.y,.04*v.per,.1); o.a=clamp(na[k]*1.15,.15,1); o.s=1; return; }
      if(q<.56){ // aristas desde la obra
        const k=i%4, v=V[k], f=frac(p.r1+t*.03);
        this.seg(p,o,[0,0],[v.x,v.y],f,.004); o.a=.85*(.35+.65*(1+clamp(na[k],0,1))/2); o.s=.85; return;
      }
      if(q<.86){ // aristas del tetraedro
        const E=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]], e=E[i%6], f=frac(p.r1-t*.02);
        this.seg(p,o,[V[e[0]].x,V[e[0]].y],[V[e[1]].x,V[e[1]].y],f,.004);
        o.a=.42*(.35+.65*(clamp(na[e[0]],0,1)+clamp(na[e[1]],0,1))/2); o.s=.75; return;
      }
      this.dust(p,o);
    },
    // 04 · Ni espectáculo ni catálogo: el cuadro, un plano de partículas en 3D que
    // gira despacio, y tres órbitas inclinadas (música, visual, plataforma) que lo
    // rodean sin tocarlo. Las partes de las órbitas que pasan por detrás se apagan.
    function(i,p,t,o,q){
      const S=Math.min(.5,this.ey*.42,this.ex*.42);
      const yaw=Math.sin(t*.22)*.75+.35, pitch=.32+Math.sin(t*.15)*.08;
      const rot=(x,y,z)=>{
        const x1=x*Math.cos(yaw)+z*Math.sin(yaw), z1=-x*Math.sin(yaw)+z*Math.cos(yaw);
        const y1=y*Math.cos(pitch)-z1*Math.sin(pitch), z2=y*Math.sin(pitch)+z1*Math.cos(pitch);
        const per=3.2/(3.2+z2); return {x:x1*per,y:y1*per,z:z2,per};
      };
      if(q<.42){ // el cuadro: un plano con la textura de la pintura
        const gx=p.r3-.5, gy=p.r4-.5, f=.5+.5*Math.sin(gx*7+t*.3)*Math.cos(gy*6-t*.25);
        const P=rot(gx*2*S,gy*2*S*1.12,(f-.5)*.03);
        o.x=P.x; o.y=P.y; o.s=.9*P.per; o.a=(.35+.6*f)*(.55+.45*P.per); return;
      }
      if(q<.94){ // tres órbitas inclinadas
        const k=i%3, R=[1.35,1.62,1.9][k]*S, sp=[.16,-.11,.08][k];
        const tx=[1.25,.55,-.85][k], tz=[.2,-.7,.5][k];
        const th=p.r1*TAU+t*sp;
        let x=Math.cos(th)*R, y=Math.sin(th)*R, z=(p.r3-.5)*.02;
        // inclinar cada órbita
        let y2=y*Math.cos(tx)-z*Math.sin(tx), z2=y*Math.sin(tx)+z*Math.cos(tx);
        let x3=x*Math.cos(tz)-y2*Math.sin(tz), y3=x*Math.sin(tz)+y2*Math.cos(tz);
        const P=rot(x3,y3,z2), front=clamp(.5-P.z/(2*R)*1.6,0,1);
        const dens=.5+.5*Math.cos(p.r1*TAU*(k+2)); // cada órbita con su ritmo de puntos
        o.x=P.x; o.y=P.y; o.s=(.6+.5*front)*P.per; o.a=(.12+.68*front)*(.45+.55*dens); return;
      }
      this.dust(p,o);
    }
  ];
  function projLabels(g,t){
    const d=this.d,pad=22*d,H=this.H,s=this.stage,nar=this.narrow();
    const tags=['La pregunta','Sin contexto','Pintura · música · diseño','Un universo por cuadro','Acompañar'];
    this.txt(String(s).padStart(2,'0')+' / 04',pad,pad+8*d,1,{a:.5});
    this.txt(tags[s].toUpperCase(),pad+64*d,pad+8*d,this.k(s,-.4),{a:.5});
    const foot=(str,k)=>this.txt(str,pad,H-pad,k,{a:.42});
    const k0=this.k(0); if(k0){this.txt('LA OBRA',this.X(0),this.Y(.085)+20*d,k0,{align:'center',a:.55});}
    const k1=this.k(1); if(k1)foot(nar?'OBRA QUE SE QUEDA EN PRIVADO':'BUENA PARTE DE LA OBRA SE QUEDA EN UN ÁMBITO PRIVADO',k1);
    const k2=this.k(2,1.2);
    if(k2){
      const sc=Math.min(1,this.ex*.72,this.ey*.72), nm=['PINTURA','MÚSICA','DISEÑO GRÁFICO'];
      ISO.forEach((C,i)=>this.txt(nm[i],this.X(C.x*sc),this.Y(C.y*sc+C.r*.32*sc)+22*d,k2,{align:'center',a:.6}));
      foot(nar?'EL DISEÑO COMO MARCO':'EL DISEÑO NO ES PROTAGONISTA: ES EL MARCO',this.k(2,1.8));
    }
    const k3=this.k(3,.8);
    if(k3){
      const nm=['IDENTIDAD','MÚSICA','VISUAL 3D','PLATAFORMA'];
      this.txt('OBRA',this.X(0),this.Y(.1)+15*d,k3,{align:'center',a:.65});
      for(let j=0;j<4;j++){const p=this.tetra(j,t);this.txt(nm[j],this.X(p.x),this.Y(p.y)-17*d,k3*(.3+.7*clamp((p.per-.75)*2.2,0,1)),{align:'center',a:.6});}
      foot(nar?'TODO NACE DE LA PINTURA':'CUATRO CAPAS QUE NACEN DE LA PINTURA, SIN DESPLAZARLA DEL CENTRO',k3);
    }
    const k4=this.k(4,.6);
    if(k4)foot(nar?'ACOMPAÑAR, NO EXHIBIR':'NI ESPECTÁCULO NI CATÁLOGO: EL CUADRO, ACOMPAÑADO Y EN EL CENTRO',k4);
  }

  // ─────────────────────────────────────────
  //  Scroll: manda el bloque que cruza el 55 % de la pantalla
  // ─────────────────────────────────────────
  function bindSteps(motion,steps){
    let raf=0;
    const pick=()=>{
      raf=0;
      if(!steps[0]||!steps[0].offsetParent)return;
      const mid=innerHeight*.55;
      let best=0;
      steps.forEach((el,i)=>{ if(el.getBoundingClientRect().top<mid)best=i; });
      steps.forEach((el,i)=>el.classList.toggle('on',i===best));
      motion.go(+steps[best].dataset.stage||best);
    };
    const req=()=>{ if(!raf)raf=requestAnimationFrame(pick); };
    addEventListener('scroll',req,{passive:true});
    addEventListener('resize',req);
    setInterval(()=>{ if(steps[0]&&steps[0].offsetParent)req(); },600);
    req();
  }

  function init(){
    const fl=document.fonts&&document.fonts.load?Promise.all([document.fonts.load('9px Dm'),document.fonts.load('500 40px Dt')]):Promise.resolve();
    fl.catch(()=>{}).then(()=>{
      const pc=document.getElementById('proc-cv');
      if(pc){
        const m=new Proc(pc), pg=document.getElementById('pg-proc');
        bindSteps(m,[...document.querySelectorAll('#pg-proc .paso')]);
        document.querySelectorAll('.pc-work button').forEach(b=>b.addEventListener('click',()=>{
          const w=b.dataset.w; m.setWork(w); pg.dataset.w=w;
          document.querySelectorAll('.pc-work button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b);});
        }));
      }
      const jc=document.getElementById('proj-cv');
      if(jc){
        const m=new Proj(jc);
        bindSteps(m,[...document.querySelectorAll('#pg-proj .pj-step')]);
      }
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
