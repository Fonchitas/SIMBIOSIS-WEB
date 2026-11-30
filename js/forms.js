// ═══════════════════════════════════════════
//  SIMBIOSIS · Cola de espera y formularios
// ═══════════════════════════════════════════
// ── QUEUE ──
let qp=Math.floor(Math.random()*7)+4;
function openQ(){document.getElementById('qpos').textContent='#'+qp;document.getElementById('qmodal').classList.add('open');}
function closeQ(){document.getElementById('qmodal').classList.remove('open');}
function submitQ(e){e.preventDefault();document.getElementById('qok').style.display='';e.target.querySelector('[type=submit]').disabled=true;document.getElementById('qpos').textContent='#'+(qp-1);}
document.getElementById('qmodal').addEventListener('click',e=>{if(e.target===e.currentTarget)closeQ();});

function submitForm(e){e.preventDefault();const b=e.target.querySelector('button');b.textContent='Enviado ✓';b.style.opacity='.5';b.disabled=true;}
