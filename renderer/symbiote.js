// Benevol: o simbionte (fundo vivo em WebGL2) e o vidro líquido.
// Simbionte: massa preta e brilhante que vive na borda de baixo, chicoteia tentáculos,
// agarra o elemento em foco (na moldura exata da capa) e engole a tela ao iniciar um jogo.
// Duas passadas: 1) a forma (campo de distância) em meia resolução; 2) a superfície em
// resolução cheia, com normais suaves lidas da forma. Tudo anda por molas, nada em degrau.
// Vidro líquido: cada peça de vidro ganha um mapa de refração do seu próprio tamanho e
// raio (borda que curva a luz, com leve aberração cromática), aplicado via backdrop-filter.
(() => {
  'use strict';
  const SVGNS = 'http://www.w3.org/2000/svg';

  // ============================================================ vidro líquido
  const GLASS = '.rail, .search, .quick, .hints, .btn:not(.primary), .chip, .tip, .card-play, .pend, #toast, .toggle, .sheet';
  const defs = document.createElementNS(SVGNS, 'svg');
  defs.setAttribute('aria-hidden', 'true');
  defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.prepend(defs);
  const filters = new Map();

  // Mapa de deslocamento de um retângulo arredondado: na faixa da borda (bezel) a imagem de
  // trás é puxada para dentro, mais forte bem na borda, como a lateral grossa de uma lente.
  function lensMap(w, h, r, bezel) {
    const k = 0.5, cw = Math.max(8, Math.round(w * k)), ch = Math.max(8, Math.round(h * k));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d'), img = x.createImageData(cw, ch), d = img.data;
    const hw = w / 2, hh = h / 2;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const px = (i + 0.5) / k - hw, py = (j + 0.5) / k - hh;
      const qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
      let dist, nx, ny;
      if (qx > 0 || qy > 0) {
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), l = Math.hypot(ox, oy) || 1;
        dist = l - r; nx = (ox / l) * Math.sign(px); ny = (oy / l) * Math.sign(py);
      } else if (qx > qy) { dist = qx - r; nx = Math.sign(px); ny = 0; } else { dist = qy - r; nx = 0; ny = Math.sign(py); }
      const t = Math.min(1, Math.max(0, -dist / bezel));
      const mag = t >= 1 ? 0 : Math.pow(1 - t, 2.4);
      const o = (j * cw + i) * 4;
      d[o] = 128 - 127 * nx * mag; d[o + 1] = 128 - 127 * ny * mag; d[o + 2] = 128; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  function filterFor(w, h, r) {
    const key = `${w}x${h}r${r}`;
    if (filters.has(key)) return filters.get(key);
    const id = 'lg' + filters.size;
    const bezel = Math.max(8, Math.min(34, Math.min(w, h) * 0.38, r + 10));
    const s = Math.round(bezel * 1.15);
    const f = document.createElementNS(SVGNS, 'filter');
    f.setAttribute('id', id);
    for (const [a, v] of [['filterUnits', 'userSpaceOnUse'], ['x', 0], ['y', 0], ['width', w], ['height', h], ['color-interpolation-filters', 'sRGB']]) f.setAttribute(a, v);
    // Três deslocamentos com forças um pouco diferentes = a borda separa as cores (aberração).
    f.innerHTML = `<feImage href="${lensMap(w, h, r, bezel)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
      <feDisplacementMap in="SourceGraphic" in2="m" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="dr"/>
      <feDisplacementMap in="SourceGraphic" in2="m" scale="${s * 0.9}" xChannelSelector="R" yChannelSelector="G" result="dg"/>
      <feDisplacementMap in="SourceGraphic" in2="m" scale="${s * 0.8}" xChannelSelector="R" yChannelSelector="G" result="db"/>
      <feColorMatrix in="dr" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
      <feColorMatrix in="dg" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
      <feColorMatrix in="db" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
      <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>`;
    defs.appendChild(f);
    filters.set(key, id);
    return id;
  }
  const glassEls = new Set();
  const ro = new ResizeObserver((list) => list.forEach((e) => fitGlass(e.target)));
  function fitGlass(el) {
    const w = Math.round(el.offsetWidth / 2) * 2, h = Math.round(el.offsetHeight / 2) * 2;
    if (!w || !h) return;
    const r = Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2));
    el.style.setProperty('--lg', `url(#${filterFor(w, h, r)})`);
  }
  let scanQueued = false;
  function scanGlass() {
    scanQueued = false;
    for (const el of glassEls) if (!el.isConnected) { ro.unobserve(el); glassEls.delete(el); }
    for (const el of document.querySelectorAll(GLASS)) if (!glassEls.has(el)) { glassEls.add(el); ro.observe(el); }
  }
  new MutationObserver(() => { if (!scanQueued) { scanQueued = true; requestAnimationFrame(scanGlass); } })
    .observe(document.body, { childList: true, subtree: true });
  scanGlass();

  // ============================================================ simbionte
  const canvas = document.getElementById('symbiote');
  const gl = canvas && canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { document.body.classList.add('no-symbiote'); return; }

  const VS = `#version 300 es
  in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const NOISE = `
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+1.), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }`;

  // Passada 1: a forma. Saída = distância (px) até a superfície; negativo = dentro.
  const FS_SHAPE = `#version 300 es
  precision highp float;
  uniform vec2 W; uniform float T, S, FA, FR, EN, P, HB, MB, MM, MK; uniform vec4 F; uniform vec2 EO;
  out vec4 o;
  ${NOISE}
  float smin(float a, float b, float k){ float h = clamp(.5 + .5*(b-a)/k, 0., 1.); return mix(b, a, h) - k*h*(1.-h); }
  float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  float sdTent(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba), 0., 1.); return length(pa - ba*h) - mix(ra, rb, h); }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, W.y*S - gl_FragCoord.y) / S;
    float m = min(W.x, W.y), t = T*1.2, d = 1e5;
    // Poça na borda de baixo.
    for (int i = 0; i < 6; i++){ float fi = float(i);
      vec2 c = vec2(W.x*(fi+.5)/6. + sin(t*.19 + fi*1.7)*W.x*.06, W.y + m*.05 + sin(t*.29 + fi*2.3)*m*.05);
      d = smin(d, length(p-c) - m*(.15 + .05*sin(fi*3.1 + t*.23) + MB*.045 + MK*.03*(.6 + .4*sin(fi*2.7))), m*.12); }
    d = smin(d, length(p - vec2(W.x + m*.04, -m*.06)) - m*(.21 + .035*sin(t*.4)), m*.1);
    d = smin(d, length(p - vec2(-m*.06, W.y*.42)) - m*(.12 + .03*sin(t*.33)), m*.1);
    // Tentáculos: esticam, chicoteiam e recolhem; a onda corre da base até a ponta.
    for (int i = 0; i < 9; i++){ float fi = float(i), ph = fi*2.17;
      float reach = pow(.5 + .5*sin(t*(.27 + .05*fi) + ph), 2.)*m*(.33 + .25*h21(vec2(fi, 3.))) + P*m*.2 + (MB*.1 + MK*.15*h21(vec2(fi, 9.)))*m;
      vec2 base = vec2(W.x*(fi + .5)/9. + sin(t*.17 + ph)*40., W.y + 10.), q = p;
      float y = clamp((base.y - p.y)/max(reach, 1.), 0., 1.);
      q.x += sin(p.y*.016 - t*(1.5 + .15*fi) + ph)*(8. + 30.*y*y)*(1. + MM*1.1);
      d = smin(d, sdTent(q, base, base + vec2(sin(t*.4 + ph)*reach*.35, -reach), 16. + 6.*sin(ph), 1.5), 22.); }
    for (int i = 0; i < 3; i++){ float fi = float(i), ph = fi*1.9 + 5.;
      float reach = (.5 + .5*sin(t*.34 + ph))*m*.4 + (MB*.06 + MK*.1)*m;
      vec2 base = vec2(W.x + 10., m*(.05 + .1*fi)), q = p;
      q.y += sin(p.x*.02 + t*1.8 + ph)*16.;
      d = smin(d, sdTent(q, base, base + vec2(-reach, reach*.45*sin(ph)), 14., 1.5), 22.); }
    d += (fbm(p/m*2.2 + vec2(t*.05, -t*.04)) - .5)*m*.075*(1. + MM*.9);
    // Simbiose: abraça a moldura exata do elemento em foco, com espinhos e três tentáculos
    // que sobem da poça, mais grossos na pegada. O "coração" (HB) faz o abraço pulsar.
    if (FA > .001){
      vec2 q = p - F.xy; float n = fbm(p/m*5. + vec2(0., t*.3));
      float ang = atan(q.y, q.x);
      float sp = pow(vn(vec2(ang*5. + 3., t*.35)), 3.)*(34. + 80.*P)*(1. + MK*1.4 + MB*.5) + pow(vn(vec2(ang*12., -t*.5)), 4.)*(18. + 40.*P)*(1. + MM*.8 + MK);
      float pad = (2. + n*12. + sp + HB*5.)*FA;
      float db = sdBox(q, F.zw + pad, FR + pad);
      for (int i = 0; i < 3; i++){ float fi = float(i) - 1.;
        vec2 b = F.xy + vec2(fi*F.z*.78, F.w*.92);
        vec2 a = vec2(b.x + fi*60. + sin(t*.6 + fi)*30., W.y + 40.), pp = p;
        float yy = clamp((a.y - p.y)/max(a.y - b.y, 1.), 0., 1.);
        pp.x += sin(p.y*.017 - t*(1.8 + fi*.25) + fi*2.)*(14. + 10.*P)*FA*(1. - yy*.7);
        db = smin(db, sdTent(pp, a, b, 4.*FA, (12. + 5.*P + 3.*HB + 4.*MK)*FA), 20.); }
      d = smin(d, db, 26.*FA + 1.);
    }
    if (EN > 0.){ float de = length(p - EO) - EN*length(W)*1.05 + (fbm(p/m*4. + t*.3) - .5)*m*.3*EN; d = smin(d, de, 60.); }
    o = vec4(clamp(d, -400., 400.), 0., 0., 1.);
  }`;

  // Passada 2: a superfície (pele molhada, brilho de óleo, veias e o coração perto do foco).
  const FS_SKIN = `#version 300 es
  precision highp float;
  uniform sampler2D D; uniform vec2 W, TX; uniform float T, S1, S2, DIM, HB, FA, MB, MM, MH, MK; uniform vec4 F;
  out vec4 o;
  ${NOISE}
  void main(){
    vec2 uv = gl_FragCoord.xy / (W*S2);
    float d = texture(D, uv).r;
    if (d > 2.){ o = vec4(0.); return; }
    vec2 p = vec2(gl_FragCoord.x, W.y*S2 - gl_FragCoord.y) / S2;
    float px = 1./S1;
    vec2 g = vec2(texture(D, uv + vec2(TX.x, 0.)).r - texture(D, uv - vec2(TX.x, 0.)).r,
                -(texture(D, uv + vec2(0., TX.y)).r - texture(D, uv - vec2(0., TX.y)).r)) / (2.*px);
    float m = min(W.x, W.y), k = clamp(-d/(m*.05), 0., 1.);
    vec3 n = normalize(vec3(g*pow(1.-k, 1.6)*2.6, 1.));
    vec3 r = reflect(vec3(0,0,-1), n);
    float env = smoothstep(.45, .9, -r.y) + smoothstep(.65, .95, -r.x)*smoothstep(.6, 0., abs(r.y))*.6 + smoothstep(.7, .95, r.x)*smoothstep(.5, 0., abs(r.y))*.25;
    float spec = pow(max(dot(r, normalize(vec3(-.45, -.62, .65))), 0.), 50.);
    float fres = pow(1. - n.z, 2.2);
    vec3 oil = mix(vec3(.05, 1., .5), vec3(0., .75, 1.), .5 + .5*n.x);
    vec3 col = vec3(.01) + vec3(1.)*(env*.85*fres + spec) + oil*fres*.55*(1. + MM*.9 + MK*.6);
    float t = T*1.2;
    float v = 1. - abs(fbm(p/m*5. + vec2(t*.07, t*.03)) - .5)*2.;
    float near = FA*exp(-length(p - F.xy)/(m*.35));
    float pulse = .55 + .45*sin(t*2. - p.y*.01 + p.x*.004);
    col += vec3(.1, 1., .52)*pow(v, 14.)*k*(pulse + near*HB*2.2 + MH*1.8 + MK*1.4);
    col += vec3(.1, 1., .52)*pow(v, 5.)*k*MK*.25;   // a batida acende as veias inteiras
    float a = smoothstep(.8/S2, -.8/S2, d);
    o = vec4(col*a*DIM, a);
  }`;

  function program(fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  let shape, skin;
  try { shape = program(FS_SHAPE); skin = program(FS_SKIN); }
  catch (err) { console.warn('simbionte desligado:', err); document.body.classList.add('no-symbiote'); return; }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const S1 = 0.5;                                    // forma: meia resolução (suave por natureza)
  const S2 = Math.min(1, devicePixelRatio || 1);     // pele: resolução cheia da tela
  const tex = gl.createTexture(), fbo = gl.createFramebuffer();
  let w1 = 2, h1 = 2;
  function resize() {
    canvas.width = Math.max(2, Math.round(innerWidth * S2)); canvas.height = Math.max(2, Math.round(innerHeight * S2));
    w1 = Math.max(2, Math.round(innerWidth * S1)); h1 = Math.max(2, Math.round(innerHeight * S1));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w1, h1, 0, gl.RED, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Molas criticamente amortecidas: tudo parte de onde está, sem saltos.
  const mk = (x = 0) => ({ x, v: 0 });
  const spring = (s, target, dt, resp) => { const w = 2 * Math.PI / resp; const a = -w * w * (s.x - target) - 2 * w * s.v; s.v += a * dt; s.x += s.v * dt; };
  const st = { x: mk(), y: mk(), w: mk(), h: mk(), r: mk(18), a: mk(), dim: mk(1), lunge: mk() };
  let seeded = false, lastEl = null, engulf = 0, engulfOn = false, eo = [0, 0];

  // O alvo é a moldura visível: num card, só a capa (não o título embaixo).
  function target() {
    if (document.body.classList.contains('intro-on') || !document.getElementById('modal').hidden) return null;
    let el = document.querySelector('#app .focus');
    if (!el || el.closest('#hero')) return null;          // o destaque cobre o fundo: nada a abraçar ali
    if (el.classList.contains('card')) el = el.querySelector('.card-art') || el;
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return null;
    const scale = el.offsetWidth ? r.width / el.offsetWidth : 1;
    const rad = Math.min((parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * scale, r.width / 2, r.height / 2);
    return { r, rad, el };
  }

  // Música dos jogos: graves incham, médios agitam, agudos acendem veias, e a batida vira o coração.
  const mus = { b: 0, m: 0, h: 0, k: 0, on: 0, last: 0, mean: [0.4, 0.4, 0.3], peak: [0.6, 0.6, 0.5], prev: 0 };
  window.__symMus = mus;   // leitura para testes
  function listen(dt, T, reduce) {
    const r = !reduce && window.BenevolMusic?.read();
    mus.on += ((r ? 1 : 0) - mus.on) * Math.min(1, dt * (r ? 3 : 1.5));
    mus.k *= Math.exp(-dt * 6.5);
    if (!r) { mus.b *= 0.9; mus.m *= 0.9; mus.h *= 0.9; return; }
    // cada banda é medida contra a própria média recente: o que importa é o quanto ela sobe
    const lv = [r.bass, r.mid, r.high].map((x, i) => {
      mus.mean[i] += (x - mus.mean[i]) * Math.min(1, dt / 1.6);
      mus.peak[i] = Math.max(x, mus.peak[i] - dt * 0.08, mus.mean[i] + 0.05);
      const floor = mus.mean[i] * 0.82;
      return Math.max(0, Math.min(1, (x - floor) / (mus.peak[i] - floor)));
    });
    const sm = (cur, x) => cur + (x - cur) * Math.min(1, dt * (x > cur ? 20 : 6));
    mus.b = sm(mus.b, lv[0] ** 1.5); mus.m = sm(mus.m, lv[1] ** 1.3); mus.h = sm(mus.h, lv[2] ** 1.3);
    // batida: o grave salta acima da média e está subindo
    const x = r.bass, jump = x - mus.mean[0];
    if (jump > 0.045 && x > mus.prev + 0.01 && T - mus.last > 0.24) { mus.k = Math.min(1.2, mus.k + 0.55 + jump * 4); mus.last = T; }
    mus.prev = x;
  }

  let last = performance.now(), raf = 0;
  const t0 = last;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
    const reduce = document.body.classList.contains('reduce-motion');
    const tg = target();
    if (tg) {
      const { r, rad, el } = tg, tx = r.left + r.width / 2, ty = r.top + r.height / 2;
      if (!seeded || reduce) { st.x.x = tx; st.y.x = ty; st.w.x = r.width / 2; st.h.x = r.height / 2; st.r.x = rad; seeded = true; }
      if (el !== lastEl && !reduce) st.lunge.v += Math.E * 2 * Math.PI / 0.5;   // bote suave (pico ~1)
      lastEl = el;
      spring(st.x, tx, dt, 0.3); spring(st.y, ty, dt, 0.3); spring(st.w, r.width / 2, dt, 0.3); spring(st.h, r.height / 2, dt, 0.3); spring(st.r, rad, dt, 0.3);
    } else lastEl = null;
    spring(st.a, tg ? 1 : 0, dt, 0.45);
    spring(st.lunge, 0, dt, 0.5);
    spring(st.dim, !document.getElementById('view-settings').hidden ? 0.32 : 1, dt, 0.5);
    engulf = engulfOn ? Math.min(1, engulf + dt / 0.75) : Math.max(0, engulf - dt / 0.5);
    const T = reduce ? 0 : (now - t0) / 1000;
    const beat = (T * 1.1) % 1, HB = reduce ? 0 : Math.exp(-beat * 11) + 0.6 * Math.exp(-Math.max(0, beat - 0.17) * 11) * (beat > 0.17);
    const FA = Math.max(0, Math.min(1.1, st.a.x));
    listen(dt, (now - t0) / 1000, reduce);
    const on = mus.on, MB = mus.b * on, MM = mus.m * on, MH = mus.h * on, MK = Math.min(1, mus.k) * on;
    const HBm = HB * (1 - on * 0.75) + MK * 1.1;      // com música, o coração bate no ritmo dela

    // 1) forma
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w1, h1);
    gl.useProgram(shape.p); const u = shape.u;
    gl.uniform2f(u.W, innerWidth, innerHeight); gl.uniform1f(u.T, T); gl.uniform1f(u.S, S1);
    gl.uniform1f(u.FA, FA); gl.uniform1f(u.FR, Math.max(0, st.r.x)); gl.uniform1f(u.P, Math.max(0, st.lunge.x));
    gl.uniform1f(u.HB, HBm); gl.uniform1f(u.MB, MB); gl.uniform1f(u.MM, MM); gl.uniform1f(u.MK, MK); gl.uniform1f(u.EN, engulf * engulf * (3 - 2 * engulf));
    gl.uniform4f(u.F, st.x.x, st.y.x, Math.max(0, st.w.x), Math.max(0, st.h.x)); gl.uniform2f(u.EO, eo[0], eo[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 2) pele
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(skin.p); const v = skin.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(v.D, 0);
    gl.uniform2f(v.W, innerWidth, innerHeight); gl.uniform2f(v.TX, 1 / w1, 1 / h1);
    gl.uniform1f(v.T, T); gl.uniform1f(v.S1, S1); gl.uniform1f(v.S2, S2); gl.uniform1f(v.DIM, st.dim.x);
    gl.uniform1f(v.HB, HBm); gl.uniform1f(v.FA, FA); gl.uniform1f(v.MB, MB); gl.uniform1f(v.MM, MM); gl.uniform1f(v.MH, MH); gl.uniform1f(v.MK, MK); gl.uniform4f(v.F, st.x.x, st.y.x, st.w.x, st.h.x);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  // Iniciar jogo: o simbionte engole a tela a partir do jogo escolhido.
  const L = document.getElementById('launching');
  new MutationObserver(() => {
    if (!L.hidden && !engulfOn) {
      eo = [parseFloat(L.style.getPropertyValue('--lx')) || innerWidth / 2, parseFloat(L.style.getPropertyValue('--ly')) || innerHeight / 2];
      engulfOn = true; document.body.classList.add('engulf');
    } else if (L.hidden && engulfOn) { engulfOn = false; document.body.classList.remove('engulf'); }
  }).observe(L, { attributes: true, attributeFilter: ['hidden'] });

  // Janela sem foco = nada desenhando (o app.js marca body.paused).
  new MutationObserver(() => (document.body.classList.contains('paused') ? stop() : start()))
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  addEventListener('resize', resize);
  resize(); start();
})();
