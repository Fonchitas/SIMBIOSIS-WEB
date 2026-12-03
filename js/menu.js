// ═══════════════════════════════════════════
//  SIMBIOSIS · Menú móvil
// ═══════════════════════════════════════════
// ── MOBILE MENU ──
let mobOpen=false;
(function(){
  const btn=document.getElementById('mob-btn');
  const menu=document.getElementById('mob-menu');
  if(!btn||!menu)return;
  btn.addEventListener('click',function(e){
    e.stopPropagation();
    mobOpen=!mobOpen;
    const bars=btn.querySelectorAll('.mob-bar');
    if(mobOpen){
      menu.style.display='block';
      requestAnimationFrame(()=>{
        menu.style.opacity='1';
        menu.style.transform='none';
      });
      document.body.style.overflow='hidden';
      bars[0].style.transform='translateY(3.25px) rotate(45deg)';
      bars[1].style.transform='translateY(-3.25px) rotate(-45deg)';
    }else{
      menu.style.opacity='0';
      menu.style.transform='translateY(-10px)';
      setTimeout(()=>{ menu.style.display='none'; },350);
      document.body.style.overflow='';
      bars[0].style.transform='';
      bars[1].style.transform='';
    }
  });
})();
function closeMob(){
  mobOpen=false;
  const menu=document.getElementById('mob-menu');
  const btn=document.getElementById('mob-btn');
  if(menu){
    menu.style.opacity='0';
    menu.style.transform='translateY(-10px)';
    setTimeout(()=>{ menu.style.display='none'; },350);
  }
  if(btn) btn.querySelectorAll('.mob-bar').forEach(b=>b.style.transform='');
  document.body.style.overflow='';
}
