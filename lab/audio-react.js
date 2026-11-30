// ═══════════════════════════════════════════════════════════════
//  SIMBIOSIS Lab · Reacción al audio
//  Compartido por los Labs de Olas y Campo.
//
//  Por qué así:
//  · Cada valor sigue a la música con un "seguidor de envolvente" de dos
//    etapas: sube en una o dos décimas de segundo y baja en torno a un
//    segundo, siempre en curva. Las partículas responden a la música, pero
//    como si estuvieran en agua: empujan con el golpe y se asientan despacio.
//  · Todo va por tiempo real (dt), no por fotograma: se mueve igual
//    a 30, 60 o 120 fps.
//  · Cada banda se mide contra su propia media de los últimos segundos,
//    así reacciona igual en un pasaje suave que en uno fuerte.
//  · Los golpes (bombo, caja, agudos) se detectan por flujo espectral:
//    cuánto sube de repente cada banda respecto a lo que venía sonando.
//  · Las bandas van en hercios, así que funciona igual con el FFT de
//    móvil (1024) que con el de escritorio (2048).
// ═══════════════════════════════════════════════════════════════
(function(){
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const k = (dt, tau) => 1 - Math.exp(-dt / tau);

  // Seguidor de envolvente en dos etapas: ataque y relajación en segundos.
  // La segunda etapa suaviza la primera, así la velocidad nunca cambia de golpe:
  // el movimiento arranca y frena en curva, sin "esquinas" ni tirones.
  function Env(att, rel){ this.att = att * 0.5; this.rel = rel * 0.5; this.a = 0; this.v = 0; }
  Env.prototype.step = function(x, dt){
    this.a += (x - this.a) * k(dt, x > this.a ? this.att : this.rel);
    this.v += (this.a - this.v) * k(dt, this.a > this.v ? this.att : this.rel);
    return this.v;
  };

  // Movimiento relativo: compara el nivel con su media de los últimos segundos.
  // 0.5 = como venía sonando; hacia 1 = crece; hacia 0 = se apaga. Reacciona igual en pasajes suaves y fuertes.
  function Rel(tau){ this.tau = tau; this.m = null; this.var = 0; }
  Rel.prototype.step = function(x, dt){
    if (this.m === null){ this.m = x; this.var = 0.0004; }
    const a = k(dt, this.tau), d = x - this.m;
    this.m += a * d; this.var = (1 - a) * (this.var + a * d * d);
    return clamp01(0.5 + 0.25 * (x - this.m) / (Math.sqrt(this.var) + 0.015));
  };

  // Golpes: flujo por encima de la media + sensibilidad × desviación, con un tiempo mínimo entre golpes
  function Onset(sens, refractory){ this.s = sens; this.r = refractory; this.m = 0; this.var = 1e-4; this.last = -9; }
  Onset.prototype.step = function(flux, t, dt){
    const a = k(dt, 1.0);
    const thr = this.m + this.s * Math.sqrt(this.var) + 0.0006;
    let hit = 0;
    if (flux > thr && t - this.last > this.r){
      hit = clamp01(0.35 + (flux - thr) / (thr + 1e-4));
      this.last = t;
    }
    const d = flux - this.m; this.m += a * d; this.var = (1 - a) * (this.var + a * d * d);
    return hit;
  };

  // Impulso que se mantiene un instante para que la envolvente tenga tiempo de subir
  function Pulse(hold){ this.hold = hold; this.v = 0; }
  Pulse.prototype.step = function(hit, dt){
    this.v = Math.max(this.v * Math.exp(-dt / this.hold), hit);
    return this.v;
  };

  const BANDS = {           // Hz
    subBass:  [20, 110],
    bass:     [110, 500],
    lowMid:   [500, 2000],
    highMid:  [2000, 6000],
    presence: [6000, 13000],
    air:      [13000, 19000],
  };
  // Relajación por banda: los graves se asientan más despacio que los agudos
  const REL = { subBass:1.10, bass:.95, lowMid:.80, highMid:.65, presence:.55, air:.50 };

  function create(analyser){
    const sr = analyser.context.sampleRate;
    const n = analyser.frequencyBinCount;
    const binHz = sr / analyser.fftSize;
    const freq = new Uint8Array(n);
    const prev = new Float32Array(n);
    const ranges = {}, fast = {}, rng = {}, slow = {};
    for (const b in BANDS){
      let lo = Math.max(1, Math.floor(BANDS[b][0] / binHz));
      let hi = Math.min(n, Math.ceil(BANDS[b][1] / binHz));
      if (hi <= lo) hi = Math.min(n, lo + 1);
      ranges[b] = [lo, hi];
      fast[b] = new Env(0.05, 0.25);
      rng[b]  = new Rel(3.0);
      slow[b] = new Env(0.16, REL[b]);
    }
    const kickO = new Onset(1.5, 0.20), snareO = new Onset(1.7, 0.10);
    const spikeO = new Onset(1.8, 0.12), beatO = new Onset(1.4, 0.28);
    const kickP = new Pulse(0.12), snareP = new Pulse(0.10), spikeP = new Pulse(0.12), beatP = new Pulse(0.15);
    // Golpes: suben en ~0,1–0,15 s y se desvanecen en ~1 s (se notan, pero en curva)
    const kickE = new Env(0.12, 1.00), snareE = new Env(0.10, 0.75);
    const spikeE = new Env(0.12, 1.00), beatE = new Env(0.16, 1.30);
    const energyE = new Env(0.30, 1.40), percE = new Env(0.20, 1.00);
    const paintE = new Env(0.25, 1.20), ecoE = new Env(0.45, 2.00);
    let t = 0;
    const out = { subBass:0, bass:0, lowMid:0, highMid:0, presence:0, air:0, energy:0,
                  spike:0, spikeRaw:0, beat:0, beatRaw:0, kick:0, snare:0, perc:0,
                  paintingReact:0, ecoReact:0 };

    function update(dt, R, playing){
      t += dt;
      const lvl = {}, flux = {};
      if (playing){
        analyser.getByteFrequencyData(freq);
        for (const b in ranges){
          const [lo, hi] = ranges[b];
          let s = 0, f = 0;
          for (let i = lo; i < hi; i++){
            const v = freq[i] / 255;
            s += v;
            const d = v - prev[i]; if (d > 0) f += d;
          }
          lvl[b] = s / (hi - lo); flux[b] = f / (hi - lo);
        }
        for (let i = 0; i < n; i++) prev[i] = freq[i] / 255;
      } else {
        for (const b in ranges){ lvl[b] = 0; flux[b] = 0; }
      }

      // Bandas continuas: parte del nivel real + parte de su movimiento normalizado
      for (const b in ranges){
        const f = fast[b].step(lvl[b], dt);
        const dyn = playing ? rng[b].step(f, dt) : 0;
        out[b] = slow[b].step(R * (0.35 * f + 0.45 * dyn), dt);
      }

      // Golpes
      const kickHit  = playing ? kickO.step(flux.subBass * 0.6 + flux.bass * 0.4, t, dt) : 0;
      const snareHit = playing ? snareO.step(flux.highMid * 0.7 + flux.presence * 0.3, t, dt) : 0;
      const spikeHit = playing ? spikeO.step((flux.highMid * 0.5 + flux.presence + flux.air * 0.7) / 2.2, t, dt) : 0;
      const beatHit  = playing ? beatO.step(flux.bass * 0.4 + flux.lowMid * 0.35 + flux.highMid * 0.25, t, dt) : 0;

      out.spikeRaw = spikeP.step(spikeHit, dt);
      out.beatRaw  = beatP.step(beatHit, dt);
      out.kick  = kickE.step(kickP.step(kickHit, dt), dt);
      out.snare = snareE.step(snareP.step(snareHit, dt), dt);
      out.spike = spikeE.step(out.spikeRaw, dt);
      out.beat  = beatE.step(out.beatRaw, dt);
      out.perc  = percE.step((out.kick * 0.6 + out.snare * 0.4) * R, dt);

      out.energy = energyE.step(out.subBass * 0.2 + out.bass * 0.25 + out.lowMid * 0.35 + out.highMid * 0.15 + out.presence * 0.05, dt);
      out.paintingReact = paintE.step((out.lowMid * 0.55 + out.highMid * 0.25 + out.spike * 0.20) * 1.3, dt);
      out.ecoReact      = ecoE.step((out.bass * 0.45 + out.lowMid * 0.40 + out.beat * 0.15) * 1.2, dt);
      return out;
    }
    return { update, freq };
  }

  window.SimbiosisAudio = { create };
})();
