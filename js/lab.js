// ═══════════════════════════════════════════
//  SIMBIOSIS · Accesos al Lab
// ═══════════════════════════════════════════
// Las tarjetas se generan en todo elemento con data-labcards="olas,campo,imagen".
// Son enlaces reales (<a href>), así que se pueden abrir en otra pestaña o compartir.

function labHref(id){ return LABS[id] ? LABS[id].href : 'lab/'; }
function openLab(id){ location.href = labHref(id); }

const LAB_ARROW='<svg width="12" height="8" viewBox="0 0 12 8" fill="none"><path d="M7 1L11 4L7 7M11 4H1" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg>';
const LAB_UPLOAD='<svg width="44" height="44" viewBox="0 0 48 48" fill="none"><rect x="6" y="6" width="36" height="36" rx="3" stroke="white" stroke-width="1.2"/><path d="M24 16V32M16 24H32" stroke="white" stroke-width="1.2" stroke-linecap="round"/></svg>';

function labCardHTML(id){
  const l=LABS[id]; if(!l) return '';
  const media = l.vid
    ? `<video autoplay loop muted playsinline preload="metadata" poster="${l.poster}" src="${l.vid}"></video>`
    : `<div class="labcard-upload">${LAB_UPLOAD}</div>`;
  return `<a class="labcard" href="${l.href}" style="--lc:${l.accent}" aria-label="${l.tit}: ${l.cta}">
    <div class="labcard-media">${media}<span class="labcard-badge">${l.num}</span></div>
    <div class="labcard-body">
      <h3 class="labcard-tit">${l.tit}</h3>
      <p class="labcard-sub">${l.sub}</p>
      <p class="labcard-desc">${l.desc}</p>
      <span class="labcard-cta">${l.cta}${LAB_ARROW}</span>
    </div>
  </a>`;
}

function renderLabCards(){
  document.querySelectorAll('[data-labcards]').forEach(el=>{
    const ids=el.dataset.labcards.split(',').map(s=>s.trim());
    el.innerHTML=ids.map(labCardHTML).join('');
  });
}
renderLabCards();
