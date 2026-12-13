// Benevol: abertura. Papel branco + o simbionte como tinta viva (WebGL2), respingos (canvas 2D)
// e uma trilha sonora sintetizada (WebAudio), numa única coreografia de ~10 s:
//  gotas pingam → a gota grande respinga → explode em tentáculos e pulsa → toma as bordas →
//  recolhe e "cospe" BENEVOL → ronda a palavra → um tentáculo corta a tela → tentáculos sobem e
//  o próprio simbionte se molda no nome "couto" → veias acendem → inunda a tela de preto e o
//  launcher (também preto) aparece por baixo, sem corte.
'use strict';

window.Intro = (() => {
  const el = document.getElementById('intro');
  const fx = document.getElementById('fx');
  const ctx = fx.getContext('2d');
  let reduce = false, started = false, sound = true, ready = false, done = false, finished = false, onDone = null, raf = 0, startedAt = 0;
  const timers = [];

  // ================================================================ áudio
  let ac = null, master = null, noiseBuf = null;
  function audio() {
    if (!sound) return null;
    if (!ac) {
      try {
        ac = new AudioContext();
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
        master = ac.createGain(); master.gain.value = 0.55; master.connect(comp);
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch { return null; }
    }
    return ac;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise({ delay = 0, dur = 0.5, from = 300, to = 3000, q = 1.4, vol = 0.2, type = 'bandpass', attack = null, pan = 0 } = {}) {
    const a = audio(); if (!a) return; const t = a.currentTime + delay;
    const s = a.createBufferSource(); s.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = a.createGain(); env(g, t, attack ?? dur * 0.5, vol, dur * 0.5);
    const p = a.createStereoPanner(); p.pan.setValueAtTime(pan, t); p.pan.linearRampToValueAtTime(-pan * 0.5, t + dur);
    s.connect(f).connect(g).connect(p).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  function tone(freq, dur, { type = 'sine', vol = 0.2, to = null, delay = 0, attack = 0.005, lp = 0, pan = 0 } = {}) {
    const a = audio(); if (!a) return; const t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, attack, vol, dur);
    let node = o;
    if (lp) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node = o.connect(f); }
    const p = a.createStereoPanner(); p.pan.value = pan;
    node.connect(g).connect(p).connect(master); o.start(t); o.stop(t + attack + dur + 0.05);
  }
  const drip = (f, vol = 0.05, delay = 0, pan = 0) => tone(f, 0.07, { vol, to: f * 2.2, delay, pan });
  const growl = (dur, vol, delay = 0, f = 55) => { tone(f, dur, { type: 'sawtooth', vol, to: f * 0.8, delay, attack: dur * 0.4, lp: 420 }); tone(f * 1.03, dur, { type: 'sawtooth', vol: vol * 0.8, to: f * 0.78, delay, attack: dur * 0.4, lp: 380 }); };
  const sfx = {
    drone: () => { tone(41, 3.4, { vol: 0.22, attack: 1.8 }); noise({ dur: 3.4, from: 120, to: 420, q: 0.7, vol: 0.05, attack: 2, type: 'lowpass' }); },
    plip: (pan, v = 1) => { drip(900 + Math.random() * 700, 0.07 * v, 0, pan); noise({ dur: 0.12, from: 1800, to: 300, q: 1, vol: 0.08 * v, attack: 0.003, type: 'lowpass', pan }); },
    fall: () => tone(2400, 0.46, { vol: 0.03, to: 520, attack: 0.05 }),
    splat: () => { noise({ dur: 0.35, from: 2600, to: 160, q: 0.8, vol: 0.5, attack: 0.004, type: 'lowpass' }); tone(80, 0.5, { vol: 0.7, to: 32 });
      for (let i = 0; i < 7; i++) drip(700 + Math.random() * 1400, 0.03, 0.06 + Math.random() * 0.4, Math.random() * 1.6 - 0.8); },
    erupt: () => { noise({ dur: 0.7, from: 180, to: 2200, q: 9, vol: 0.35, attack: 0.25 }); noise({ dur: 0.6, from: 260, to: 1600, q: 11, vol: 0.22, delay: 0.08, pan: 0.8 });
      noise({ dur: 0.6, from: 240, to: 1800, q: 11, vol: 0.22, delay: 0.12, pan: -0.8 }); growl(1.1, 0.09); },
    thump: (v = 1) => { tone(62, 0.28, { vol: 0.75 * v, to: 38 }); noise({ dur: 0.12, from: 400, to: 90, q: 0.7, vol: 0.12 * v, attack: 0.003, type: 'lowpass' }); },
    slam: () => { tone(70, 0.6, { vol: 0.5, to: 30 }); noise({ dur: 0.5, from: 1200, to: 120, q: 0.8, vol: 0.3, type: 'lowpass', attack: 0.01 });
      for (let i = 0; i < 5; i++) drip(500 + Math.random() * 900, 0.025, 0.1 + Math.random() * 0.5, Math.random() * 2 - 1); },
    suck: () => { noise({ dur: 0.5, from: 3400, to: 140, q: 6, vol: 0.3, attack: 0.3 }); tone(420, 0.45, { vol: 0.08, to: 70, attack: 0.2 }); },
    word: () => { tone(98, 1.5, { vol: 0.75, to: 38 }); tone(196, 0.9, { type: 'triangle', vol: 0.12, to: 98 }); noise({ dur: 0.9, from: 6000, to: 260, q: 1, vol: 0.25 });
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 1.6, { vol: 0.03, delay: 0.08 + i * 0.05, attack: 0.04 })); },
    letter: (i) => drip(560 + i * 70, 0.035, 0, -0.6 + i * 0.17),
    creep: () => { growl(1.8, 0.05, 0, 46); noise({ dur: 1.6, from: 200, to: 700, q: 6, vol: 0.08, attack: 0.9, pan: 0.6 }); },
    strike: () => { noise({ dur: 0.32, from: 300, to: 5200, q: 2.5, vol: 0.32, attack: 0.22, pan: -0.9 }); noise({ dur: 0.2, from: 4000, to: 600, q: 1, vol: 0.35, delay: 0.26, attack: 0.003, pan: 0.6 });
      tone(55, 0.5, { vol: 0.55, to: 28, delay: 0.26 }); growl(0.7, 0.08, 0.2, 60); },
    lift: () => noise({ dur: 0.5, from: 400, to: 1800, q: 1.4, vol: 0.1 }),
    credit: () => tone(659, 0.8, { vol: 0.05, attack: 0.06 }),
    feed: () => { growl(1.3, 0.06, 0, 49); noise({ dur: 1.2, from: 150, to: 1400, q: 8, vol: 0.14, attack: 0.9 });
      for (let i = 0; i < 9; i++) noise({ dur: 0.12, from: 700 + i * 120, to: 250, q: 5, vol: 0.06, delay: 0.25 + i * 0.1, attack: 0.02, pan: Math.sin(i) * 0.5 }); },
    couto: () => { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.9, { type: 'triangle', vol: 0.06, delay: i * 0.07, attack: 0.01 }));
      tone(65, 0.9, { vol: 0.55, to: 40 }); noise({ dur: 0.4, from: 7000, to: 2500, q: 2, vol: 0.12, delay: 0.25 }); noise({ dur: 0.5, from: 1400, to: 200, q: 5, vol: 0.18, delay: 0.3 }); },
    fun: () => tone(1318, 1, { vol: 0.03, attack: 0.15 }),
    flood: () => { growl(0.9, 0.16, 0, 50); noise({ dur: 0.8, from: 200, to: 5200, q: 1.2, vol: 0.32, attack: 0.6 }); tone(110, 0.7, { vol: 0.4, to: 40, delay: 0.55 });
      noise({ dur: 0.3, from: 1500, to: 100, q: 0.7, vol: 0.4, delay: 0.62, type: 'lowpass', attack: 0.005 }); },
  };

  // ================================================================ parâmetros animados (tweens)
  const P = { drop: 0, spl: 0, ten: 0, ret: 0, edge: 0, reach: 0, gf: 0, cov: 0, prog: 0, wy: 0.5, pulse: 0, strike: 0, feed: 0, couto: 0, drip: 0 };
  const tw = [];
  const ease = { in: (x) => x * x * x, out: (x) => 1 - Math.pow(1 - x, 3), inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    back: (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2), lin: (x) => x };
  const to = (k, v, ms, e = 'inOut') => { for (let i = tw.length - 1; i >= 0; i--) if (tw[i].k === k) tw.splice(i, 1); tw.push({ k, a: P[k], b: v, t0: performance.now(), ms, e }); };
  function stepTweens(now) {
    for (let i = tw.length - 1; i >= 0; i--) {
      const t = tw[i], x = Math.min(1, (now - t.t0) / t.ms);
      P[t.k] = t.a + (t.b - t.a) * ease[t.e](x);
      if (x >= 1) tw.splice(i, 1);
    }
  }
  // batida: incha rápido e relaxa devagar
  const beat = (v = 1) => { to('pulse', v, 90, 'out'); setTimeout(() => to('pulse', 0, 520, 'out'), 95); sfx.thump(v); };
  const shake = (px = 6, ms = 380) => {
    const k = [0, 1, -1, 0.8, -0.6, 0.4, -0.2, 0].map((f, i) => ({ transform: `translate(${(i % 2 ? 1 : -1) * f * px}px, ${f * px * 0.5}px)` }));
    for (const c of [sc, fx]) c && c.animate(k, { duration: ms, easing: 'cubic-bezier(.36,.07,.19,.97)' });
  };

  // ================================================================ simbionte da abertura (tinta viva)
  const sc = document.getElementById('isym');
  const gl = sc && sc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  let prog = null, tex = null;
  const U = {};
  const FS = `#version 300 es
  precision highp float;
  uniform vec2 W, CP; uniform float T, S, DROP, SPL, TEN, RET, EDGE, REACH, GF, COV, PROG, WY, PULSE, STRIKE, FEED, COUTO, DRIP;
  uniform vec3 DR[8];
  uniform sampler2D TX;
  out vec4 o;
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+1.), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
  float smin(float a, float b, float k){ float h = clamp(.5 + .5*(b-a)/k, 0., 1.); return mix(b, a, h) - k*h*(1.-h); }
  float sdTent(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba), 0., 1.); return length(pa - ba*h) - mix(ra, rb, h); }
  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  // um tentáculo que chicoteia da base b na direção dir, com comprimento L
  float whip(vec2 p, vec2 b, vec2 dir, float L, float r0, float amp, float ph){
    vec2 l = rot(atan(dir.y, dir.x))*(p - b);
    float u = clamp(l.x/max(L, 1.), 0., 1.);
    l.y += sin(l.x*.03 - T*5. + ph)*(4. + amp*u);
    return sdTent(l, vec2(0.), vec2(L, 0.), r0, 1.5);
  }
  // o nome "couto" moldado em tinta: campo a partir do texto borrado
  float coutoField(vec2 p){
    vec2 wob = (vec2(fbm(p*.03 + T*.9), fbm(p*.03 - T*.8 + 9.)) - .5)*mix(14., 2.5, COUTO);
    float ta = texture(TX, (p + wob)/W).a;
    return (mix(.97, .5, COUTO) - ta)*14. + (1. - smoothstep(0., .12, ta))*400.;
  }
  float map(vec2 p){
    float m = min(W.x, W.y), d = 1e5, t = T;
    vec2 c = vec2(W.x*.5, W.y*.5);
    float pu = 1. + PULSE*.38;
    // a gota caindo (estica na queda)
    if (DROP > 0. && SPL < .05){ vec2 q = p - vec2(c.x, mix(-80., c.y, DROP*DROP)); q.y /= 1. + 1.4*DROP; d = min(d, length(q) - 15.); }
    // a poça do impacto
    float pr = SPL*m*.075*(1. - RET)*pu;
    if (pr > .5) d = smin(d, length(p - c) - pr - (fbm((p-c)/m*9. + t*.6) - .5)*pr*.7, 18.);
    // a explosão de tentáculos
    if (TEN > 0. && RET < .999){
      for (int i = 0; i < 9; i++){ float fi = float(i);
        float ang = fi*.698 + .2 + sin(t*.9 + fi)*.12;
        float L = TEN*(1. - RET)*m*(.28 + .3*h21(vec2(fi, 7.)))*(1. + PULSE*.12);
        vec2 l = rot(-ang)*(p - c);
        float u = clamp(l.x/max(L, 1.), 0., 1.);
        l.y += sin(l.x*.035 - t*7. + fi*1.3)*(3. + 16.*u);
        d = smin(d, sdTent(l, vec2(0.), vec2(L, 0.), (16. + 6.*sin(fi))*(1. - RET*.6)*pu, 1.5), 16.); }
    }
    // a massa que ronda as bordas
    if (EDGE > 0.){
      float e = EDGE*(1. - GF*.35)*(1. + PULSE*.08);
      for (int i = 0; i < 4; i++){ float fi = float(i);
        vec2 k = vec2(mod(fi, 2.)*W.x, floor(fi/2.)*W.y);
        d = smin(d, length(p - k) - m*(.2 + .04*sin(t*.7 + fi*2.))*e, m*.1); }
      for (int i = 0; i < 6; i++){ float fi = float(i);
        vec2 k = vec2(W.x*(fi + .5)/6. + sin(t*.4 + fi)*40., fi < 3. ? W.y + 20. : -20.);
        if (fi >= 3.) k.x = W.x*(fi - 2.5)/3.5;
        d = smin(d, length(p - k) - m*(.09 + .03*sin(t*.9 + fi*1.7))*e, m*.09); }
      // tentáculos que saem das bordas e espreitam a palavra
      for (int i = 0; i < 7; i++){ float fi = float(i), ph = fi*2.3;
        vec2 b = fi < 4. ? vec2(W.x*(fi + .5)/4., W.y + 30.) : vec2(fi < 6. ? -30. : W.x + 30., fi < 6. ? W.y*(.3 + .35*(fi - 4.)) : W.y*.5);
        vec2 tg = vec2(c.x, W.y*WY);
        vec2 dir = normalize(tg - b + vec2(sin(t*.5 + ph)*120., 0.));
        float L = (REACH*(1. - GF*.7)*(.65 + .35*sin(t*1.1 + ph)) + .15)*e*length(tg - b)*.92;
        d = smin(d, whip(p, b, dir, L, 19., 22., ph), 20.); }
    }
    // o golpe: um tentáculo atravessa a tela de um lado a outro
    if (STRIKE > 0.){
      vec2 b = vec2(-40., W.y*.47);
      d = smin(d, whip(p, b, vec2(1., -.06), STRIKE*W.x*1.08, 26., 46., 1.), 26.);
    }
    // tentáculos que sobem e alimentam o nome
    if (FEED > 0.){
      for (int i = 0; i < 3; i++){ float fi = float(i);
        vec2 b = vec2(CP.x + (fi - 1.)*W.x*.16, W.y + 30.);
        vec2 dv = CP + vec2((fi - 1.)*30., 8.) - b;
        d = smin(d, whip(p, b, dv, FEED*length(dv), 13., 14., fi*2.), 18.); }
    }
    if (COUTO > 0.) d = smin(d, coutoField(p), 10.);
    // o nome escorre: gotas crescem na base das letras, esticam, se soltam e caem
    if (DRIP > 0. && abs(p.x - CP.x) < W.x*.25 && p.y > CP.y - 60.){
      for (int i = 0; i < 8; i++){
        if (DR[i].z < .5) continue;
        float fi = float(i);
        float ph = fract(T*(.28 + .07*mod(fi*3., 5.)) + fract(fi*.618));
        vec2 b = DR[i].xy - vec2(0., 3.);
        float Lm = (20. + 16.*fract(fi*.37))*DRIP;
        float dd;
        if (ph < .75){
          float g = smoothstep(0., .75, ph), L = Lm*g;
          vec2 e = b + vec2(sin(T*2. + fi)*1.2*g, L);
          dd = smin(sdTent(p, b, e, 3.2, 1.4 + g), length((p - e)*vec2(1., .85)) - 2.2 - 3.*g, 4.);
        } else {
          float f = (ph - .75)/.25;
          vec2 q = p - vec2(b.x, b.y + Lm + 6. + 700.*f*f);
          dd = length(q*vec2(1., .7 + .3*(1. - f))) - 4.6;
          dd = min(dd, sdTent(p, b, b + vec2(0., Lm*(1. - f)*.7), 3.2, 1.2));
        }
        d = smin(d, dd, 5.);
      }
    }
    // a barra de carregamento: um fio de tinta vivo, com pulsos correndo e gotas penduradas
    if (PROG > 0. && COV < .5){
      float bw = min(W.x*.22, 340.), y0 = W.y*.9, x0 = c.x - bw*.5, len = max(bw*PROG, 1.), x1 = x0 + len;
      float yc = y0 + sin(p.x*.05 - t*4.)*1.4;
      float r = 1.7 + 1.5*pow(max(0., sin(p.x*.06 - t*7.)), 3.) + PULSE*.8;
      float db = sdTent(vec2(p.x, p.y - yc + y0), vec2(x0, y0), vec2(x1, y0), r, r);
      for (int i = 0; i < 3; i++){ float fi = float(i);
        float dx = x0 + len*(.22 + .3*fi), hl = (4. + 7.*fract(t*.45 + fi*.37))*step(dx, x1 - 6.);
        db = smin(db, sdTent(p, vec2(dx, y0), vec2(dx, y0 + hl), 1.6, 2.2 + hl*.08), 3.); }
      d = smin(d, db, 4.);
    }
    // a inundação final, das bordas para dentro
    if (COV > 0.){
      float de = min(min(p.x, W.x - p.x), min(p.y, W.y - p.y));
      d = smin(d, de - COV*max(W.x, W.y)*.62 + (fbm(p/m*4. + t*.4) - .5)*m*.22*COV, 50.);
    }
    d += (fbm(p/m*2.5 + vec2(t*.08, -t*.05)) - .5)*m*.025;
    return d;
  }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, W.y*S - gl_FragCoord.y) / S;
    float d = map(p);
    if (d > 60.){ o = vec4(0.); return; }
    float e = 1.3;
    vec2 g = vec2(map(p + vec2(e, 0.)) - d, map(p + vec2(0., e)) - d) / e;
    float m = min(W.x, W.y), k = clamp(-d/(m*.045), 0., 1.);
    vec3 n = normalize(vec3(g*pow(1.-k, 1.6)*2.6, 1.));
    vec3 r = reflect(vec3(0,0,-1), n);
    float env = smoothstep(.45, .9, -r.y) + smoothstep(.65, .95, -r.x)*smoothstep(.6, 0., abs(r.y))*.6;
    float spec = pow(max(dot(r, normalize(vec3(-.45, -.62, .65))), 0.), 50.);
    float fres = pow(1. - n.z, 2.2);
    vec3 oil = mix(vec3(.05, 1., .5), vec3(0., .75, 1.), .5 + .5*n.x);
    vec3 col = vec3(.012) + vec3(1.)*(env*.75*fres + spec*.95) + oil*fres*.3*(1. + GF*2.)*(1. - COV*.6)*(1. - STRIKE*.85);
    float v = 1. - abs(fbm(p/m*5. + vec2(T*.08, T*.03)) - .5)*2.;
    col += vec3(.1, 1., .52)*pow(v, 14.)*k*(.25 + GF*3. + PULSE*1.2)*(1. - COV*.92);
    // o nome: tinta preta com borda e veias verdes acesas
    if (COUTO > 0.){
      float ic = smoothstep(.2, .55, texture(TX, p/W).a)*COUTO*(1. - COV);
      float vv = 1. - abs(fbm(p*.09 + vec2(T*.6, -T*.4)) - .5)*2.;
      col += vec3(.09, 1., .5)*ic*(fres*.9 + pow(vv, 10.)*(.35 + GF*1.4));
    }
    float a = smoothstep(.8/S, -.8/S, d);
    float sh = .2*exp(-max(d, 0.)/14.)*(1. - a);
    if (COUTO > 0.) sh *= 1. - smoothstep(.0, .25, texture(TX, p/W).a);           // sombra de contato no papel
    o = vec4(col*a, a + sh);
  }`;
  function setupGL() {
    if (!gl) return false;
    try {
      prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'], [gl.FRAGMENT_SHADER, FS]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(prog, s);
      }
      gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (err) { console.warn('abertura sem simbionte:', err); return false; }
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['W', 'CP', 'T', 'S', 'DROP', 'SPL', 'TEN', 'RET', 'EDGE', 'REACH', 'GF', 'COV', 'PROG', 'WY', 'PULSE', 'STRIKE', 'FEED', 'COUTO', 'TX', 'DRIP', 'DR']) U[n] = gl.getUniformLocation(prog, n);
    tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.uniform1i(U.TX, 0);
    return true;
  }
  const SC = 0.75;
  let glOk = false, cp = [0, 0], drips = null;
  const dripPh = new Array(8).fill(0);

  // Desenha o nome "couto" (borrado) na posição real dele e manda para o shader como campo.
  function bakeCouto() {
    const who = el.querySelector('.who'), r = who.getBoundingClientRect(), cs = getComputedStyle(who);
    const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
    const g = c.getContext('2d');
    g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.filter = 'blur(2px)'; g.fillStyle = '#000';
    cp = [r.left + r.width / 2, r.top + r.height / 2];
    g.fillText('couto', cp[0], cp[1] + parseFloat(cs.fontSize) * 0.04);
    // a base de cada letra: de onde a tinta vai escorrer
    const x0 = Math.floor(r.left), w = Math.ceil(r.width), y0 = Math.floor(r.top), h = Math.ceil(r.height + 20);
    const px = g.getImageData(x0, y0, w, h).data, dr = new Float32Array(24);
    for (let i = 0; i < 8; i++) {
      const x = Math.round(w * (0.08 + 0.84 * i / 7) + (i % 2 ? 4 : -4));
      let bottom = -1;
      for (let y = 0; y < h; y++) if (px[(y * w + x) * 4 + 3] > 140) bottom = y;
      if (bottom > 0) dr.set([x0 + x, y0 + bottom, 1], i * 3);
    }
    drips = dr;
    gl.useProgram(prog); gl.uniform3fv(U.DR, dr);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }

  // ================================================================ respingos e pingos (canvas 2D)
  let Wd = 0, Hd = 0, dpr = 1;
  const parts = [], drops = [];
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2); Wd = fx.width = innerWidth * dpr; Hd = fx.height = innerHeight * dpr;
    if (glOk) { sc.width = Math.round(innerWidth * SC); sc.height = Math.round(innerHeight * SC); gl.viewport(0, 0, sc.width, sc.height); }
  }
  function splash(cx, cy, n, { green = false, speed = 9, up = 0.6, size = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = (Math.random() ** 0.6) * speed * dpr;
      parts.push({ x: cx * dpr, y: cy * dpr, vx: Math.cos(ang) * sp * 1.5, vy: Math.sin(ang) * sp * up - Math.random() * 3 * dpr, life: 1,
        decay: Math.random() * 0.018 + 0.01, r: (Math.random() * 3.2 + 0.8) * dpr * size, g: green });
    }
  }
  // um pingo pequeno que cai do topo e respinga onde bate
  const plip = (x, y) => drops.push({ x: x * dpr, y: -20 * dpr, ty: y * dpr, vy: 4 * dpr });
  function frame(now) {
    raf = requestAnimationFrame(frame);
    stepTweens(now);
    if (glOk) {
      gl.uniform2f(U.W, innerWidth, innerHeight); gl.uniform2f(U.CP, cp[0], cp[1]);
      gl.uniform1f(U.T, (now - startedAt) / 1000); gl.uniform1f(U.S, SC);
      gl.uniform1f(U.DROP, P.drop); gl.uniform1f(U.SPL, P.spl); gl.uniform1f(U.TEN, P.ten); gl.uniform1f(U.RET, P.ret);
      gl.uniform1f(U.EDGE, P.edge); gl.uniform1f(U.REACH, P.reach); gl.uniform1f(U.GF, P.gf); gl.uniform1f(U.COV, P.cov);
      gl.uniform1f(U.PROG, P.prog); gl.uniform1f(U.WY, P.wy); gl.uniform1f(U.PULSE, P.pulse); gl.uniform1f(U.STRIKE, P.strike);
      gl.uniform1f(U.FEED, P.feed); gl.uniform1f(U.COUTO, P.couto); gl.uniform1f(U.DRIP, P.drip);
      // som de cada gota que se solta (mesma fase do shader)
      if (drips && P.drip > 0.5) for (let i = 0; i < 8; i++) {
        if (!drips[i * 3 + 2]) continue;
        const T = (now - startedAt) / 1000, ph = (T * (0.28 + 0.07 * ((i * 3) % 5)) + ((i * 0.618) % 1)) % 1;
        if (dripPh[i] < 0.75 && ph >= 0.75) sfx.plip((drips[i * 3] / innerWidth) * 2 - 1, 0.4);
        dripPh[i] = ph;
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    ctx.clearRect(0, 0, Wd, Hd);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.vy += 1.1 * dpr; d.y += d.vy;
      if (d.y >= d.ty) { drops.splice(i, 1); splash(d.x / dpr, d.ty / dpr, 22, { speed: 5, size: 0.7 }); sfx.plip((d.x / Wd) * 2 - 1); continue; }
      ctx.fillStyle = '#080809'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 4 * dpr, (6 + d.vy * 0.4) * dpr, 0, 0, 6.283); ctx.fill();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vx *= 0.95; p.vy = p.vy * 0.95 + 0.28 * dpr; p.life -= p.decay;
      if (p.life <= 0 || p.y > Hd + 20) { parts.splice(i, 1); continue; }
      const sp = Math.hypot(p.vx, p.vy), rr = p.r * (0.5 + p.life * 0.5);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.g ? `rgba(24,224,127,${p.life})` : `rgba(8,8,9,${Math.min(1, p.life * 1.3)})`;
      ctx.beginPath(); ctx.ellipse(0, 0, rr * (1 + sp * 0.12 / dpr), rr, 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
  }
  const centerOf = (sel) => { const r = el.querySelector(sel).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // ================================================================ linha do tempo
  function letters(sel, text) { el.querySelector(sel).innerHTML = [...text].map((c, k) => `<span class="ch" style="--k:${k}">${c}</span>`).join(''); }
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const stage = (n) => el.classList.add('s' + n);

  function start({ sounds = true, reduced = false } = {}) {
    reduce = reduced; started = true; sound = sounds; startedAt = performance.now();
    letters('.w1', 'BENEVOL'); letters('.w2', 'LAUNCHER'); letters('.who', 'couto');
    glOk = !reduce && setupGL();
    if (!glOk) el.classList.add('no-isym');
    resize(); addEventListener('resize', resize); raf = requestAnimationFrame(frame);
    if (reduce) { [0, 1, 2, 5, 6, 7].forEach(stage); at(300, () => { finished = true; maybeExit(); }); return; }
    const W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2;
    at(0, () => sfx.drone());
    // 1. pingos: algo está vazando lá de cima
    at(250, () => plip(W * 0.31, H * 0.62));
    at(700, () => plip(W * 0.72, H * 0.38));
    at(1050, () => plip(W * 0.44, H * 0.8));
    // 2. a gota grande cai e respinga
    at(1350, () => { to('drop', 1, 480, 'in'); sfx.fall(); });
    at(1830, () => { P.spl = 0.05; to('spl', 1, 260, 'out'); sfx.splat(); splash(cx, cy, 100, { speed: 12 }); shake(7); });
    // 3. explode em tentáculos e o coração bate
    at(1990, () => { to('ten', 1, 620, 'back'); sfx.erupt(); });
    at(2380, () => { to('edge', 1, 1500, 'out'); });
    at(2700, () => beat(1));
    at(2960, () => beat(0.7));
    at(3400, () => beat(1));
    at(3660, () => beat(0.7));
    // 4. recolhe para o centro e cospe a palavra
    at(3900, () => { to('ret', 1, 420, 'in'); sfx.suck(); });
    at(4330, () => { stage(0); stage(1); sfx.word(); shake(9, 420); splash(...centerOf('.i-word'), 130, { speed: 13, up: 0.45 }); to('prog', Math.max(P.prog, 0.15), 600); });
    at(5100, () => { stage(2); [...'LAUNCHER'].forEach((_, i) => setTimeout(() => sfx.letter(i), i * 60)); });
    // 5. ronda: os tentáculos das bordas espreitam a palavra
    at(5500, () => { stage(3); to('reach', 1, 1400, 'inOut'); sfx.creep(); });
    // 6. o golpe: um tentáculo corta a tela por trás da palavra
    at(6750, () => { to('reach', 0.3, 500, 'out'); to('strike', 1, 300, 'in'); sfx.strike(); });
    at(7050, () => { shake(12, 460); beat(0.8); splash(W * 0.98, H * 0.45, 70, { speed: 10 }); splash(...centerOf('.i-word'), 50, { speed: 8 }); });
    at(7250, () => { to('strike', 0, 650, 'inOut'); });
    at(7450, () => { stage(4); to('wy', 0.45, 900); sfx.lift(); });
    at(7800, () => { stage(5); sfx.credit(); });
    // 7. o simbionte sobe e se molda no nome "couto"
    at(8150, () => {
      if (glOk) { el.classList.add('sym-couto'); requestAnimationFrame(bakeCouto); }
      to('feed', 1, 650, 'out'); to('reach', 0.15, 600, 'out'); sfx.feed();
    });
    at(8600, () => { stage(6); to('couto', 1, 900, 'out'); });
    at(9300, () => { to('drip', 1, 900, 'out'); sfx.couto(); beat(1); to('gf', 1, 220, 'out'); to('feed', 0, 700, 'inOut'); shake(5);
      splash(cp[0] || cx, cp[1] || cy, 70, { green: true, speed: 9 }); setTimeout(() => to('gf', 0.3, 1200), 260); });
    at(10000, () => { stage(7); sfx.fun(); });
    at(10300, () => beat(0.6));
    at(11300, () => beat(0.5));
    at(12000, () => { finished = true; maybeExit(); });
  }

  function progress(p, label) {
    to('prog', Math.max(P.prog, Math.max(0, Math.min(1, p))), 500, 'out');
    if (label) document.getElementById('intro-status').textContent = label;
  }
  function setReady() { ready = true; progress(1, 'Pronto'); maybeExit(); }

  function skip() {
    if (done || !started) return;
    timers.forEach(clearTimeout); timers.length = 0;
    el.classList.remove('sym-couto');
    [0, 1, 2, 4, 5, 6, 7].forEach(stage);
    P.drop = 1; P.spl = 1; P.ten = 1; P.ret = 1; P.couto = 0; P.feed = 0; P.drip = 0; P.strike = 0; to('edge', 1, 300);
    finished = true; maybeExit(true);
  }

  // 8. inundação: o simbionte cobre o papel; por baixo já está o launcher, também preto.
  function maybeExit(fast = false) {
    if (done || !finished || !ready) return;
    done = true;
    const ms = fast || !glOk ? 420 : 800;
    sfx.flood();
    el.classList.add('flood');
    to('cov', 1, ms, 'in');
    setTimeout(() => { onDone && onDone(); el.classList.add('out'); }, ms);
    setTimeout(() => { el.classList.add('gone'); cancelAnimationFrame(raf); removeEventListener('resize', resize); }, ms + 700);
  }

  // Qualquer tecla, clique ou botão do controle pula a abertura.
  addEventListener('keydown', (e) => { if (started && !done) { e.stopImmediatePropagation(); e.preventDefault(); skip(); } }, true);
  el.addEventListener('mousedown', skip);
  (function padWatch() {
    if (done) return;
    if (started) {
      const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
      if (gp && gp.buttons.some((b) => b.pressed) && performance.now() - startedAt > 400) skip();
    }
    requestAnimationFrame(padWatch);
  })();

  return { start, progress, setReady, skip, onDone: (fn) => { onDone = fn; }, get active() { return started && !done; } };
})();
