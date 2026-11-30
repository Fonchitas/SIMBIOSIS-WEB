// ═══════════════════════════════════════════
//  SIMBIOSIS · Navegación entre páginas
// ═══════════════════════════════════════════
// La web sigue siendo de una sola página, pero cada sección tiene su dirección
// (#lab, #obras, #obra/olas…). Así el botón atrás funciona y se puede enlazar
// directamente al Lab, por ejemplo desde un QR o desde la vuelta de un Lab.

const PGN={'home':'001','works':'002','det':'002','proj':'003','art':'004','proc':'005','lab':'006','join':'007'};
const INK=['proc','lab'];
const ROUTES={home:'',proj:'#proyecto',works:'#obras',art:'#artistas',proc:'#proceso',lab:'#lab',join:'#participa'};
let cp='home';

// Aparición al hacer scroll — rv, rv-l, rv-r, rv-s, rv-line, rv-num
const rvo=new IntersectionObserver(ee=>{
  ee.forEach(e=>{
    if(e.isIntersecting){
      e.target.classList.add('vis');
      rvo.unobserve(e.target);
    }
  });
},{threshold:.06,rootMargin:'0px 0px -40px 0px'});

function observePage(id){
  setTimeout(()=>{
    const pg=document.getElementById('pg-'+id);
    if(!pg)return;
    pg.querySelectorAll('.rv,.rv-l,.rv-r,.rv-s,.rv-line,.rv-num').forEach(el=>{
      if(!el.classList.contains('vis'))rvo.observe(el);
    });
  },80);
}

function setHash(h){
  const now=location.hash||'';
  if(now===(h||''))return;
  history.pushState(null,'',h||(location.pathname+location.search));
}

function gp(id,opts){
  opts=opts||{};
  if(!opts.fromRoute) setHash(id==='det'?('#obra/'+curDetId):ROUTES[id]);
  if(id===cp)return;
  const prevEl=document.getElementById('pg-'+cp);
  const nxEl=document.getElementById('pg-'+id);
  if(!nxEl)return;
  prevEl.classList.add('out');
  setTimeout(()=>{
    prevEl.classList.remove('on','out');
    nxEl.classList.add('on');
    cp=id;
    window.scrollTo(0,0);
    document.getElementById('nnm').textContent=PGN[id]||'001';
    const nav=document.getElementById('nav');
    if(INK.includes(id)){nav.classList.add('ink');nav.classList.remove('scrolled');}
    else{nav.classList.remove('ink');}
    document.querySelectorAll('.nlinks a,.nav-lab').forEach(a=>a.classList.toggle('act',a.dataset.p===id));
    observePage(id);
  },280);
}

// Lee la dirección actual y abre la página que toca
function routeFromHash(){
  const h=location.hash||'';
  if(h.indexOf('#obra/')===0){
    const id=h.slice(6);
    if(WD[id]){openDet(id,{fromRoute:true});return;}
  }
  const id=Object.keys(ROUTES).find(k=>ROUTES[k]===h)||'home';
  gp(id,{fromRoute:true});
}
window.addEventListener('popstate',routeFromHash);

window.addEventListener('scroll',()=>{
  const scrolled=window.scrollY>30;
  const nav=document.getElementById('nav');
  if(!INK.includes(cp)){
    nav.classList.toggle('scrolled',scrolled);
  }
  if(scrolled){
    document.querySelectorAll('#pg-'+cp+' .rv:not(.vis),#pg-'+cp+' .rv-l:not(.vis),#pg-'+cp+' .rv-r:not(.vis),#pg-'+cp+' .rv-s:not(.vis)').forEach(el=>{
      const r=el.getBoundingClientRect();
      if(r.top<window.innerHeight-40)el.classList.add('vis');
    });
  }
},{passive:true});
