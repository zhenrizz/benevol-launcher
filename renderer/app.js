// Benevol — interface (biblioteca, navegação espacial, teclado, controle, sons, diagnóstico).
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const api = window.benevol;
// Voltando do modo jogo: pula a abertura e entra direto na biblioteca.
window.__noIntro = new URLSearchParams(location.search).has('resume');

const state = {
  games: [],
  report: null,
  config: null,
  tab: 'library',      // library | apps | settings
  filter: 'all',
  sort: 'recent',      // recent | az
  query: '',
  focusKey: null,
  lastMainKey: null,
  input: 'kb',         // kb | pad | mouse
  launching: false,
  modalGame: null,
  modalReturnKey: null,
  heroId: null,
  ready: false,
};

// ---------------------------------------------------------------- ícones
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.4-7.2a1 1 0 0 0 0-1.8L8.5 3.9A1 1 0 0 0 7 4.8Z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7 1-5.6-4-3.9 5.5-.8Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.8 2"/></svg>',
  hourglass: '<svg viewBox="0 0 24 24"><path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5-8 8.5s8 3.5 8 8.5"/></svg>',
  gamepad: '<svg viewBox="0 0 24 24"><path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 5.5l-.8 3.4a2.2 2.2 0 0 1-3.8 1L14.5 16h-5l-1.8 1.9a2.2 2.2 0 0 1-3.8-1l-.8-3.4A4.5 4.5 0 0 1 7.5 8Z"/><path d="M8 11v3M6.5 12.5h3"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/></svg>',
  folderPlus: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/><path d="M12 11v5M9.5 13.5h5"/></svg>',
  image: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5C18 5.5 21.5 12 21.5 12a17 17 0 0 1-3 3.8M6.4 6.4A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.4-1.1"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4h-4"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  minimize: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="12" rx="2"/><path d="M9 20.5h6M8 11h8"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  power: '<svg viewBox="0 0 24 24"><path d="M12 3v9M6.3 6.6a8 8 0 1 0 11.4 0"/></svg>',
  boot: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M8 20h8M12 16.5V20M9.5 10.5l2 2 3.5-3.5"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
  wand: '<svg viewBox="0 0 24 24"><path d="m4 20 11-11M14 4v3M12.5 5.5h3M19 9v3M17.5 10.5h3M18 3v1.5M17.25 3.75h1.5"/><path d="m13 8 3 3"/></svg>',
  key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2 2M14 9l2 2"/></svg>',
  chevron: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

const ORIGIN_LABEL = { steam: 'Steam', epic: 'Epic Games', gog: 'GOG', xbox: 'Xbox', ubisoft: 'Ubisoft', riot: 'Riot', custom: 'Manual', folder: 'Pasta', shortcut: 'Atalho', app: 'App' };
const originOf = (g) => g.origin || ORIGIN_LABEL[g.source] || 'PC';
const FILTERS = [
  { id: 'all', label: 'Todos', always: true },
  { id: 'fav', label: 'Favoritos', always: true },
  { id: 'recent', label: 'Recentes', always: true },
  ...['steam', 'epic', 'gog', 'xbox', 'ubisoft', 'riot', 'custom', 'folder', 'shortcut'].map((id) => ({ id, label: ORIGIN_LABEL[id] })),
];
const TABS = ['library', 'apps', 'settings'];

// ---------------------------------------------------------------- utilidades
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const stats = (g) => state.config.stats[g.id] || { plays: 0, lastPlayed: 0, playtime: 0 };
const isFav = (g) => state.config.favorites.includes(g.id);
const isHidden = (g) => state.config.hidden.includes(g.id);
const gameById = (id) => state.games.find((g) => g.id === id);
const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function ago(ts) {
  if (!ts) return 'Nunca';
  const s = (ts - Date.now()) / 1000;
  for (const [u, n] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(s) >= n) return rtf.format(Math.round(s / n), u);
  }
  return 'Agora mesmo';
}
function playtime(sec) {
  if (!sec) return '—';
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

// Capa tipográfica imediata (aparece no mesmo quadro, sem esperar imagem).
const genCover = (g) => `<div class="gen" style="--h:${hash(g.title) % 360}"><span class="gen-title">${esc(g.title)}</span></div>`;
const artHTML = (g, url) => (url ? `<img src="${esc(url)}" alt="" decoding="async" data-fallback="${esc(g.id)}">` : genCover(g));
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
  const g = gameById(img.dataset.fallback);
  if (g) img.outerHTML = genCover(g);
}, true);

// ---------------------------------------------------------------- sons (WebAudio, sem arquivos)
let actx;
function tone(freq, dur = 0.06, { type = 'sine', vol = 0.05, to = null, delay = 0 } = {}) {
  if (!state.config?.settings.sounds) return;
  try {
    actx ||= new AudioContext();
    const t = actx.currentTime + delay;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch {}
}
// Sons do simbionte: gotas, vidro e massa viva. Tudo sintetizado (WebAudio), nada baixado.
let noiseBuf;
function goo({ freq = 600, to = 200, q = 6, dur = 0.12, vol = 0.12, delay = 0, type = 'lowpass' } = {}) {
  if (!state.config?.settings.sounds) return;
  try {
    actx ||= new AudioContext();
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.5, actx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = actx.currentTime + delay;
    const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    src.buffer = noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(actx.destination); src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.03);
  } catch {}
}
// Gota: seno que sobe rápido (a bolha estourando na superfície).
const drop = (f = 700, vol = 0.05, delay = 0) => tone(f, 0.06, { vol, to: f * 2.1, delay });
const sfx = {
  move: () => { drop(620 + Math.random() * 90, 0.035); goo({ freq: 1800, to: 500, q: 8, dur: 0.05, vol: 0.03 }); },
  // Selecionar: toque de vidro + a massa se esticando.
  select: () => { tone(1568, 0.22, { vol: 0.03 }); tone(2349, 0.18, { vol: 0.016, delay: 0.01 }); goo({ freq: 300, to: 1400, q: 10, dur: 0.16, vol: 0.09 }); tone(110, 0.12, { vol: 0.06, to: 70 }); },
  back: () => { tone(900, 0.08, { vol: 0.03, to: 420 }); goo({ freq: 1200, to: 250, q: 9, dur: 0.12, vol: 0.06 }); },
  tab: () => { drop(520, 0.04); drop(780, 0.03, 0.06); goo({ freq: 900, to: 300, q: 7, dur: 0.1, vol: 0.04 }); },
  fav: () => { tone(1318, 0.16, { vol: 0.03 }); tone(1975, 0.22, { vol: 0.025, delay: 0.07 }); drop(900, 0.03, 0.02); },
  error: () => { tone(140, 0.2, { type: 'square', vol: 0.018, to: 90 }); goo({ freq: 400, to: 120, q: 4, dur: 0.18, vol: 0.08 }); },
  // Iniciar: o simbionte engole a tela (rosnado grave + massa varrendo) e o vidro brilha no fim.
  launch: () => {
    tone(55, 1.1, { vol: 0.16, to: 38 }); tone(82, 0.9, { type: 'sawtooth', vol: 0.02, to: 41 });
    goo({ freq: 180, to: 2400, q: 5, dur: 0.75, vol: 0.16 });
    goo({ freq: 2600, to: 160, q: 3, dur: 0.9, vol: 0.08, delay: 0.25 });
    for (let i = 0; i < 5; i++) drop(500 + i * 140, 0.025, 0.1 + i * 0.09);
    tone(1760, 0.9, { vol: 0.02, delay: 0.55 }); tone(2637, 1.1, { vol: 0.012, delay: 0.62 });
  },
};

// ---------------------------------------------------------------- análise da música (o simbionte dança com ela)
// Copia o som do <audio> (captureStream, não desvia a saída) para um analisador. O simbionte lê
// graves, médios, agudos e as batidas daqui a cada quadro.
const musicBus = {
  ctx: null, an: null, src: null, bins: null, el: null,
  attach(a) {
    try {
      this.ctx ||= new AudioContext();
      if (!this.an) { this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0.5; this.an.minDecibels = -80; this.an.maxDecibels = -6; this.bins = new Uint8Array(this.an.frequencyBinCount); }
      const stream = a.captureStream?.();
      if (!stream || !stream.getAudioTracks().length) return;
      this.src?.disconnect();
      this.src = this.ctx.createMediaStreamSource(stream); this.src.connect(this.an); this.el = a;
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (err) { console.warn('música sem análise:', err); }
  },
  detach(a) { if (this.el === a) { this.src?.disconnect(); this.src = null; this.el = null; } },
  // bandas em 0..1; null quando nada toca
  read() {
    const a = this.el;
    if (!this.an || !a || a.paused || a.volume < 0.02) return null;
    this.an.getByteFrequencyData(this.bins);
    const hz = this.ctx.sampleRate / this.an.fftSize, band = (lo, hi) => {
      let s = 0, n = 0; for (let i = Math.max(1, Math.floor(lo / hz)); i <= Math.ceil(hi / hz); i++) { s += this.bins[i]; n++; }
      return n ? s / n / 255 : 0;
    };
    return { bass: band(30, 140), mid: band(250, 2000), high: band(3500, 11000), vol: a.volume };
  },
};
window.BenevolMusic = musicBus;

// ---------------------------------------------------------------- música de tema (estilo PS5)
// Toca a música do jogo em foco depois de uma pequena pausa, com fade de entrada; troca com crossfade.
const theme = {
  cur: null, id: null, timer: null, focused: true,
  vol() { return state.config?.settings.themeMusic === false ? 0 : (state.config?.settings.themeVolume ?? 0.35); },
  fade(a, to, ms, done) {
    cancelAnimationFrame(a._raf);
    const from = a.volume, t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) a._raf = requestAnimationFrame(step); else done?.();
    };
    a._raf = requestAnimationFrame(step);
  },
  stop(ms = 500) {
    clearTimeout(this.timer); this.id = null;
    const a = this.cur; this.cur = null;
    if (a) this.fade(a, 0, ms, () => { musicBus.detach(a); a.pause(); a.removeAttribute('src'); a.load(); });
  },
  want(g, delay = 650) {
    clearTimeout(this.timer);
    const src = g?.music;
    if (!src || !this.vol() || Intro.active || state.launching) { if (this.id && this.id !== g?.id) this.stop(); return; }
    if (this.id === g.id) return;
    this.timer = setTimeout(() => this.play(g), delay);
  },
  play(g) {
    if (!this.focused) return;
    this.stop(700);
    const a = new Audio(g.music);
    a.loop = true; a.volume = 0; a.preload = 'auto';
    this.cur = a; this.id = g.id;
    a.addEventListener('playing', () => { if (this.cur === a) musicBus.attach(a); });
    a.play().then(() => this.fade(a, this.vol(), 1400)).catch(() => {});
  },
  // Janela sem foco (jogo aberto, alt+tab): pausa; ao voltar, retoma de onde parou.
  setFocused(f) {
    this.focused = f;
    const a = this.cur;
    if (!a) return;
    if (!f) this.fade(a, 0, 350, () => a.pause());
    else a.play().then(() => this.fade(a, this.vol(), 900)).catch(() => {});
  },
  applyVolume() { if (this.cur) { if (!this.vol()) this.stop(300); else this.fade(this.cur, this.vol(), 300); } },
};
// Qual jogo "manda" na música para o elemento em foco: card, botões do destaque ou página do jogo.
function themeFor(el) {
  if (state.modalGame) return state.modalGame;
  const id = el?.dataset.id || el?.dataset.play || el?.dataset.info || el?.dataset.favbtn;
  if (id) return gameById(id);
  if (el?.closest('#hero')) return gameById(state.heroId);
  return null;
}

// ---------------------------------------------------------------- toast
let toastTimer;
function toast(msg, error = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('error', error); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  if (error) sfx.error();
}

// ---------------------------------------------------------------- dados visíveis
const kindForTab = () => (state.tab === 'apps' ? 'app' : 'game');
function baseList() {
  return state.games.filter((g) => g.kind === kindForTab() && (state.config.settings.showHidden || !isHidden(g)));
}
function visibleGames() {
  const q = state.query.trim().toLowerCase();
  let list = baseList();
  if (state.tab === 'library') {
    if (state.filter === 'fav') list = list.filter(isFav);
    else if (state.filter === 'recent') list = list.filter((g) => stats(g).lastPlayed);
    else if (state.filter !== 'all') list = list.filter((g) => g.source === state.filter);
  }
  if (q) list = list.filter((g) => g.title.toLowerCase().includes(q));
  const az = (a, b) => a.title.localeCompare(b.title, 'pt-BR');
  return list.sort(state.sort === 'az' ? az : (a, b) => (stats(b).lastPlayed - stats(a).lastPlayed) || (isFav(b) - isFav(a)) || az(a, b));
}
function defaultHeroGame(list) {
  const played = list.filter((g) => stats(g).lastPlayed).sort((a, b) => stats(b).lastPlayed - stats(a).lastPlayed)[0];
  return played || list.find(isFav) || list[0] || null;
}

// ---------------------------------------------------------------- renderização
function render() {
  $$('.rail-btn[data-tab]').forEach((b) => { b.classList.toggle('active', b.dataset.tab === state.tab); b.dataset.key = 'tab:' + b.dataset.tab; });
  $$('.rail-btn[data-action]').forEach((b) => { b.dataset.key = 'rail:' + b.dataset.action; });
  const settings = state.tab === 'settings';
  $('#view-library').hidden = settings;
  $('#view-settings').hidden = !settings;
  renderQuick();
  if (settings) renderSettings(); else renderLibrary();
  restoreFocus();
}

function renderQuick() {
  const recent = state.games.filter((g) => g.kind === 'game' && stats(g).lastPlayed && !isHidden(g))
    .sort((a, b) => stats(b).lastPlayed - stats(a).lastPlayed).slice(0, 6);
  $('#quick').innerHTML = recent.map((g) => `<button class="q-btn" data-nav data-key="q:${esc(g.id)}" data-info="${esc(g.id)}" aria-label="${esc(g.title)}">${artHTML(g, g.cover)}</button>`).join('');
}

function renderLibrary() {
  const list = visibleGames();
  const isApps = state.tab === 'apps';
  const filter = FILTERS.find((f) => f.id === state.filter);
  $('#lib-title').textContent = state.query ? `Resultados para “${state.query}”` : isApps ? 'Apps e lançadores' : filter.id === 'all' ? 'Biblioteca' : filter.label;
  $('#lib-count').textContent = plural(list.length, isApps ? 'app' : 'jogo', isApps ? 'apps' : 'jogos');

  // Filtros: só origens que têm jogos.
  const all = baseList();
  const n = { all: all.length, fav: all.filter(isFav).length, recent: all.filter((g) => stats(g).lastPlayed).length };
  for (const g of all) n[g.source] = (n[g.source] || 0) + 1;
  $('#filters').innerHTML = isApps ? '' : FILTERS.filter((f) => f.always || n[f.id]).map((f) =>
    `<button class="pill ${state.filter === f.id ? 'active' : ''}" role="tab" aria-selected="${state.filter === f.id}" data-nav data-key="f:${f.id}" data-filter="${f.id}">${f.label}<span class="n">${n[f.id] || 0}</span></button>`).join('');
  $('#sorts').innerHTML = [['recent', 'Recentes primeiro'], ['az', 'A–Z']].map(([id, label]) =>
    `<button class="pill ${state.sort === id ? 'active' : ''}" data-nav data-key="sort:${id}" data-sort="${id}">${label}</button>`).join('');

  const hero = $('#hero');
  const showHero = list.length > 0 && !state.query;
  hero.hidden = !showHero;
  if (showHero) {
    const keep = state.heroId && list.find((g) => g.id === state.heroId);
    renderHero(keep || defaultHeroGame(list), true);
  }

  $('#grid').innerHTML = list.map((g) => {
    const s = stats(g);
    const sub = g.kind === 'app' ? originOf(g) : s.playtime ? playtime(s.playtime) : s.lastPlayed ? ago(s.lastPlayed) : originOf(g);
    return `
    <button class="card" role="listitem" data-nav data-key="card:${esc(g.id)}" data-id="${esc(g.id)}" aria-label="${esc(g.title)}">
      <div class="card-art">
        ${artHTML(g, g.cover)}
        <div class="card-badges">
          <span class="chip ${g.origin === 'VODKA' ? 'blue' : ''}">${esc(originOf(g))}</span>
          ${g.missing ? '<span class="chip warn">Não encontrado</span>' : ''}
          ${isHidden(g) ? '<span class="chip">Oculto</span>' : ''}
          ${isFav(g) ? `<span class="chip fav">${ICON.star}</span>` : ''}
        </div>
        <span class="card-play">${ICON.play}</span>
      </div>
      <span class="card-name">${esc(g.title)}</span>
      <span class="card-sub">${esc(sub)}</span>
    </button>`;
  }).join('');

  const empty = $('#empty');
  empty.hidden = list.length > 0;
  if (!list.length) {
    empty.innerHTML = state.query
      ? `<strong>Nada encontrado</strong><span>Nenhum item com “${esc(state.query)}”.</span>`
      : state.filter === 'fav' ? '<strong>Sem favoritos ainda</strong><span>Selecione um jogo e aperte Y (ou F) para favoritar.</span>'
      : state.filter === 'recent' ? '<strong>Nada jogado ainda</strong><span>Os jogos que você abrir pelo Benevol aparecem aqui.</span>'
      : `<strong>Nenhum jogo aqui</strong><span>Adicione um jogo ou uma pasta de jogos.</span><button class="btn primary" data-nav data-key="empty:add" data-action="add-game">${ICON.plus}Adicionar jogo</button>`;
  }
}

// Destaque: pré-carrega a imagem e só então faz o crossfade por opacidade.
let heroSide = 'l1', heroToken = 0;
function preload(url) {
  if (!url) return Promise.resolve(true);
  const img = new Image(); img.src = url;
  return img.decode().then(() => true, () => false);
}
async function renderHero(g, force = false) {
  if (!g) return;
  if (!force && g.id === state.heroId) return;
  const changed = g.id !== state.heroId;
  state.heroId = g.id;
  const hero = $('#hero');
  const token = ++heroToken;
  writeHeroContent(g, changed);
  if (!changed && $('.hero-layer.on', hero)) return;
  const url = g.hero || g.cover;
  const ok = await preload(url);
  if (token !== heroToken) return; // o foco já mudou de novo
  const next = heroSide === 'l1' ? 'l2' : 'l1';
  const nEl = $('.hero-layer.' + next, hero), oEl = $('.hero-layer.' + heroSide, hero);
  nEl.style.backgroundImage = url && ok ? `url('${url}')` : '';
  nEl.innerHTML = url && ok ? '' : genCover(g);
  nEl.classList.add('on'); oEl.classList.remove('on');
  heroSide = next;
}
function writeHeroContent(g, animate) {
  const s = stats(g);
  const isApp = g.kind === 'app';
  const focused = state.focusKey?.startsWith('hero:') ? state.focusKey : null;
  const c = $('.hero-content');
  c.innerHTML = `
    <div class="hero-tags"><span class="chip ${g.origin === 'VODKA' ? 'blue' : ''}">${esc(originOf(g))}</span>${isFav(g) ? `<span class="chip">${ICON.star}Favorito</span>` : ''}</div>
    ${g.logo ? `<img class="hero-logo" src="${esc(g.logo)}" alt="${esc(g.title)}">` : `<h2 class="hero-title">${esc(g.title)}</h2>`}
    <div class="hero-meta">
      <span>${ICON.clock}${s.lastPlayed ? esc(ago(s.lastPlayed)) : isApp ? 'Pronto para abrir' : 'Ainda não jogado'}</span>
      ${s.plays ? `<span>${ICON.gamepad}${plural(s.plays, 'sessão', 'sessões')}</span>` : ''}
      ${s.playtime ? `<span>${ICON.hourglass}${playtime(s.playtime)}</span>` : ''}
    </div>
    <div class="hero-actions">
      <button class="btn lg primary" data-nav data-key="hero:play" data-play="${esc(g.id)}">${ICON.play}${isApp ? 'Abrir' : 'Jogar'}</button>
      <button class="btn lg" data-nav data-key="hero:info" data-info="${esc(g.id)}">${ICON.info}Detalhes</button>
      <button class="btn lg icon ${isFav(g) ? 'on' : ''}" data-nav data-key="hero:fav" data-favbtn="${esc(g.id)}" aria-label="${isFav(g) ? 'Desfavoritar' : 'Favoritar'}">${ICON.star}</button>
    </div>`;
  if (animate) { c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap'); }
  if (focused) $(`[data-key="${focused}"]`)?.classList.add('focus');
}

function row(key, icon, title, desc, { toggle = null, action, danger = false } = {}) {
  return `<button class="set-row" data-nav data-key="set:${key}" data-action="${action}">
    <span class="ico ${danger ? 'danger' : ''}">${ICON[icon]}</span>
    <span class="set-text"><b>${title}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</span>
    ${toggle === null ? `<span class="set-arrow">${ICON.chevron}</span>` : `<span class="toggle ${toggle ? 'on' : ''}" role="switch" aria-checked="${toggle}"></span>`}
  </button>`;
}

function renderSettings() {
  const st = state.config.settings;
  const r = state.report || { origins: [], pending: [], duplicates: [] };
  const games = state.games.filter((g) => g.kind === 'game').length;
  const apps = state.games.filter((g) => g.kind === 'app').length;
  $('#settings-summary').textContent = `${plural(games, 'jogo', 'jogos')} e ${plural(apps, 'app', 'apps')} encontrados no seu PC.`;

  const origins = r.origins.map((o) => {
    const v = o.key === 'app' ? o.apps : o.games;
    const extra = o.key === 'steam' && o.apps ? `, mais ${plural(o.apps, 'app', 'apps')}` : '';
    return `<div class="origin ${v ? 'has' : ''}"><b>${v}</b><span>${esc(o.label)}${o.key === 'app' ? '' : ''}${extra}</span></div>`;
  }).join('');

  const pend = r.pending.map((p, i) => {
    const acts = [];
    if (p.type === 'url') acts.push(`<button class="btn" data-nav data-key="p:${i}:add" data-pend="add:${i}">${ICON.plus}Adicionar mesmo assim</button>`);
    if (p.type === 'choose') {
      (p.candidates || []).slice(0, 3).forEach((c, j) => acts.push(`<button class="btn" data-nav data-key="p:${i}:c${j}" data-pend="cand:${i}:${j}">${ICON.check}${esc(c.split(/[\\/]/).pop())}</button>`));
      acts.push(`<button class="btn" data-nav data-key="p:${i}:pick" data-pend="pick:${i}">${ICON.folder}Escolher .exe</button>`);
    }
    acts.push(`<button class="btn" data-nav data-key="p:${i}:ign" data-pend="ignore:${i}">${ICON.x}Ignorar</button>`);
    return `<div class="pend"><div class="pend-head"><b>${esc(p.title)}</b><small>${esc(p.reason)}${p.folder ? ' — ' + esc(p.folder) : ''}</small></div><div class="pend-actions">${acts.join('')}</div></div>`;
  }).join('');

  const folders = (state.config.folders || []).map((f, i) => row(`fold:${i}`, 'folder', f, 'Pasta de jogos portáteis. Enter remove', { action: `remove-folder:${i}` })).join('');
  const hiddenN = state.config.hidden.length;

  $('#settings').innerHTML = `
    <div class="set-group">Biblioteca</div>
    <p class="set-note">Jogos por origem. O Benevol só lê manifestos, registro e atalhos; nada é executado durante a busca.</p>
    <div class="origins">${origins}</div>
    ${r.duplicates.length ? `<p class="set-note">${plural(r.duplicates.length, 'duplicata unida', 'duplicatas unidas')}: ${r.duplicates.map((d) => `${esc(d.dropped)} (${esc(d.droppedOrigin)} → ${esc(d.keptOrigin)})`).join(', ')}</p>` : ''}
    ${row('rescan', 'refresh', 'Procurar jogos novamente', 'Steam, Epic, GOG, Xbox, Ubisoft, Riot, EA, atalhos e suas pastas', { action: 'rescan' })}
    ${row('add', 'plus', 'Adicionar jogo', 'Escolha o .exe de qualquer jogo do PC', { action: 'add-game' })}
    ${row('folder', 'folderPlus', 'Adicionar pasta de jogos', 'Para jogos portáteis: uma pasta com um jogo ou várias subpastas', { action: 'add-folder' })}
    ${folders}
    <div class="set-group">Banners</div>
    <p class="set-note">Capa, fundo e logo baixados automaticamente da loja Steam ou da Epic Games Store para jogos sem arte. Só o nome do jogo é enviado. Capas escolhidas por você nunca são trocadas.</p>
    ${row('music', 'music', 'Música dos jogos', 'Toca a música de tema do jogo em foco, como no menu do PS5', { toggle: st.themeMusic !== false, action: 'toggle:themeMusic' })}
    ${row('musicvol', 'music', 'Volume da música', ['Baixo', 'Médio', 'Alto'][[0.18, 0.35, 0.6].indexOf(st.themeVolume ?? 0.35)] || 'Médio', { action: 'musicvol' })}
    ${row('musicnow', 'wand', 'Buscar músicas agora', 'Baixa o áudio do trailer oficial (Steam) para os jogos sem música', { action: 'musicnow' })}
    ${row('autoart', 'wand', 'Banners automáticos', 'Procura arte ao abrir o Benevol e ao adicionar jogos', { toggle: st.autoArt !== false, action: 'toggle:autoArt' })}
    ${row('artnow', 'image', 'Buscar banners agora', `${plural(Object.keys(state.config.art || {}).length, 'jogo com banner baixado', 'jogos com banner baixado')}`, { action: 'art-now' })}
    <label class="set-row key-row" data-nav data-key="set:sgdb" data-action="sgdb-key">
      <span class="ico">${ICON.key}</span>
      <span class="set-text"><b>Chave do SteamGridDB (opcional)</b><small>Amplia a busca para jogos fora da Steam e da Epic. Crie a sua em steamgriddb.com, em Preferências → API.</small>
        <input id="sgdb" type="password" placeholder="Cole sua chave e aperte Enter" value="${esc(st.sgdbKey || '')}" spellcheck="false" autocomplete="off"></span>
    </label>
    ${r.pending.length ? `<div class="set-group">Precisam de cadastro manual</div><p class="set-note">${plural(r.pending.length, 'item encontrado', 'itens encontrados')} que o Benevol não conseguiu confirmar sozinho.</p>${pend}` : ''}
    <div class="set-group">Experiência</div>
    ${row('intro', 'sparkle', 'Abertura animada', 'Animação de entrada com efeitos e sons', { toggle: st.intro !== false, action: 'toggle:intro' })}
    ${row('motion', 'eyeOff', 'Reduzir movimento', 'Desliga animações e transições do Benevol', { toggle: !!st.reduceMotion, action: 'toggle:reduceMotion' })}
    ${row('sounds', 'sound', 'Sons da interface', 'Efeitos sonoros ao navegar', { toggle: st.sounds, action: 'toggle:sounds' })}
    ${row('hidden', 'eye', 'Mostrar jogos ocultos', hiddenN ? `${hiddenN} oculto(s)` : 'Nenhum jogo oculto', { toggle: st.showHidden, action: 'toggle:showHidden' })}
    ${row('gamemode', 'power', 'Modo jogo: liberar RAM', 'Ao iniciar um jogo, o Benevol fecha a janela e fica só na bandeja (≈500 MB livres). Volta sozinho quando o jogo fecha', { toggle: st.gameMode !== false, action: 'toggle:gameMode' })}
    ${row('boost', 'sparkle', 'Prioridade alta para o jogo', 'Dá prioridade de CPU ao jogo aberto pelo Benevol (não vale para jogos que pedem administrador)', { toggle: st.boostGame !== false, action: 'toggle:boostGame' })}
    ${st.gameMode === false ? row('min', 'minimize', 'Minimizar ao iniciar um jogo', 'O Benevol volta sozinho quando o jogo fecha', { toggle: st.minimizeOnLaunch, action: 'toggle:minimizeOnLaunch' }) : ''}
    ${row('full', 'expand', 'Tela cheia', 'Atalho: F11', { toggle: st.fullscreen, action: 'toggle:fullscreen' })}
    ${row('boot', 'boot', 'Iniciar com o Windows', 'Abre o Benevol ao ligar o PC', { toggle: st.startWithWindows, action: 'toggle:startWithWindows' })}
    <div class="set-group">Sistema</div>
    ${row('quit', 'power', 'Sair do Benevol', 'Fecha o launcher', { action: 'quit', danger: true })}`;
}

// ---------------------------------------------------------------- foco e navegação espacial
function navItems() {
  const scope = state.modalGame ? $('#modal') : $('#app');
  return $$('[data-nav]', scope).filter((el) => !el.closest('[hidden]') && el.offsetParent !== null);
}
const current = () => (state.focusKey && $(`[data-key="${CSS.escape(state.focusKey)}"]`)) || null;

let heroTimer;
function setFocus(el, { sound = true, scroll = true } = {}) {
  if (!el) return;
  const prev = $('.focus');
  if (prev === el) return;
  prev?.classList.remove('focus');
  el.classList.add('focus');
  state.focusKey = el.dataset.key;
  if (el.closest('#main')) state.lastMainKey = el.dataset.key;
  if (el.tagName === 'INPUT') { if (document.activeElement !== el) document.activeElement?.blur?.(); }
  else el.focus({ preventScroll: true });
  if (scroll) scrollIntoMain(el);
  if (sound) sfx.move();
  if (el.dataset.id && !$('#hero').hidden) {
    const g = gameById(el.dataset.id);
    clearTimeout(heroTimer);
    heroTimer = setTimeout(() => renderHero(g), 90);
  }
  updateHints();
  theme.want(themeFor(el));
}

function scrollIntoMain(el) {
  const main = $('#main');
  if (!main.contains(el)) return;
  if (el.closest('#hero')) return main.scrollTo({ top: 0, behavior: 'smooth' });
  const mr = main.getBoundingClientRect(), er = el.getBoundingClientRect();
  const topPad = 110, bottomPad = 110;
  if (er.top < mr.top + topPad) main.scrollBy({ top: er.top - mr.top - topPad, behavior: 'smooth' });
  else if (er.bottom > mr.bottom - bottomPad) main.scrollBy({ top: er.bottom - mr.bottom + bottomPad, behavior: 'smooth' });
}

function restoreFocus() {
  const items = navItems();
  const want = state.modalGame ? null : items.find((el) => el.dataset.key === state.focusKey);
  const el = want || items.find((x) => x.classList.contains('card')) || items.find((x) => x.closest('#main')) || items[0];
  $('.focus')?.classList.remove('focus');
  state.focusKey = null;
  setFocus(el, { sound: false });
}

function move(dir) {
  const from = current();
  if (!from) return restoreFocus();
  const back = state.lastMainKey && $(`[data-key="${CSS.escape(state.lastMainKey)}"]`);
  if (back && !state.modalGame && back.offsetParent && ((dir === 'right' && from.closest('.rail')) || (dir === 'down' && from.closest('.topbar')))) return setFocus(back);

  // Mede pelo retângulo de layout (sem a escala do foco), então a navegação não "pula".
  const box = (el) => { const r = el.getBoundingClientRect(); return r; };
  const f = box(from.classList.contains('card') ? from.querySelector('.card-name') || from : from);
  const F = from.getBoundingClientRect();
  const fx = F.left + F.width / 2, fy = F.top + F.height / 2;
  let best = null, bestScore = Infinity;
  const inMain = !!from.closest('#main');
  for (const el of navItems()) {
    if (el === from) continue;
    // Para cima/baixo dentro do conteúdo nunca pula para a barra lateral.
    if (inMain && (dir === 'up' || dir === 'down') && el.closest('.rail')) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let primary, overlap, cross;
    if (dir === 'right') { if (r.left < F.right - 12) continue; primary = r.left - F.right; overlap = Math.min(F.bottom, r.bottom) - Math.max(F.top, r.top); cross = Math.abs(cy - fy); }
    else if (dir === 'left') { if (r.right > F.left + 12) continue; primary = F.left - r.right; overlap = Math.min(F.bottom, r.bottom) - Math.max(F.top, r.top); cross = Math.abs(cy - fy); }
    else if (dir === 'down') { if (r.top < F.bottom - 12) continue; primary = r.top - F.bottom; overlap = Math.min(F.right, r.right) - Math.max(F.left, r.left); cross = Math.abs(cx - fx); }
    else { if (r.bottom > F.top + 12) continue; primary = F.top - r.bottom; overlap = Math.min(F.right, r.right) - Math.max(F.left, r.left); cross = Math.abs(cx - fx); }
    if ((dir === 'left' || dir === 'right') && overlap <= 0) continue;
    const score = Math.max(primary, 0) + (overlap > 0 ? cross * 0.3 : cross * 2.5 + 400);
    if (score < bestScore) { bestScore = score; best = el; }
  }
  void f;
  // Saindo do conteúdo para a esquerda: sempre cai na seção ativa da barra lateral.
  if (dir === 'left' && !state.modalGame && !from.closest('.rail') && (!best || best.closest('.rail'))) {
    best = $('.rail-btn.active') || $$('.rail-btn')[0];
  }
  if (best) setFocus(best);
}

// ---------------------------------------------------------------- ações
function activate(el = current()) {
  if (!el) return;
  if (el.tagName === 'INPUT') { el.focus(); return; }
  el.click();
}

// Mouse em cima de um jogo = foco (destaque e música), como no PS5. Só reage a movimento real do mouse.
let lastMouse = '';
document.addEventListener('mousemove', (e) => {
  const k = `${e.screenX},${e.screenY}`;
  if (k === lastMouse || Intro.active) return; lastMouse = k;
  const el = e.target.closest('.card[data-nav]');
  if (el && el !== current() && !state.modalGame) setFocus(el, { sound: false, scroll: false });
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-nav]');
  if (!el || Intro.active) return;
  if (el !== current() && el.tagName !== 'INPUT') setFocus(el, { sound: false, scroll: false });
  if (el.dataset.id) return launch(gameById(el.dataset.id), el);
  if (el.dataset.play) return launch(gameById(el.dataset.play), el);
  if (el.dataset.info) return openModal(gameById(el.dataset.info));
  if (el.dataset.favbtn) return toggleFav(gameById(el.dataset.favbtn));
  if (el.dataset.filter) return setFilter(el.dataset.filter);
  if (el.dataset.sort) return setSort(el.dataset.sort);
  if (el.dataset.tab) return setTab(el.dataset.tab, true);
  if (el.dataset.pend) return pendingAction(el.dataset.pend);
  if (el.dataset.action) return runAction(el.dataset.action, el);
  if (el.dataset.modal) return modalAction(el.dataset.modal);
});

function setFilter(f) {
  sfx.select();
  state.filter = f; state.query = ''; $('#search').value = '';
  state.tab = 'library'; state.heroId = null;
  state.focusKey = 'f:' + f; // o foco fica no filtro escolhido
  render();
}
function setSort(s) { sfx.select(); state.sort = s; state.focusKey = 'sort:' + s; render(); }

function setTab(tab, fromRail = false) {
  if (tab === state.tab) return;
  sfx.tab();
  state.tab = tab; state.lastMainKey = null; state.heroId = null;
  state.query = ''; $('#search').value = '';
  $('#main').scrollTo({ top: 0 });
  state.focusKey = fromRail ? 'tab:' + tab : null;
  render();
  if (!fromRail) {
    const first = navItems().find((el) => el.classList.contains('card')) || navItems().find((el) => el.closest('#main'));
    if (first) setFocus(first, { sound: false });
  }
}
function cycleTab(d) { setTab(TABS[(TABS.indexOf(state.tab) + d + TABS.length) % TABS.length]); }

async function saveCfg(patch) { state.config = await api.setConfig(patch); }

async function runAction(action) {
  if (action === 'quit') return api.quit();
  if (action === 'minimize') return api.minimize();
  if (action === 'add-game') return addGame();
  if (action === 'add-folder') return addFolder();
  if (action.startsWith('remove-folder:')) {
    const i = +action.split(':')[1];
    const f = state.config.folders[i];
    await saveCfg({ folders: state.config.folders.filter((_, j) => j !== i) });
    sfx.back(); await rescan(); return toast(`Pasta removida: ${f}`);
  }
  if (action === 'art-now') { sfx.select(); return runArt({}); }
  if (action === 'musicnow') { sfx.select(); toast('Procurando músicas…'); return runMusic({ force: false, retry: true }, { quiet: false }); }
  if (action === 'musicvol') {
    const steps = [0.18, 0.35, 0.6], cur = state.config.settings.themeVolume ?? 0.35;
    await saveCfg({ settings: { themeVolume: steps[(steps.indexOf(cur) + 1) % steps.length] } });
    sfx.select(); theme.applyVolume(); return render();
  }
  if (action === 'sgdb-key') { const i = $('#sgdb'); setFocus(i); i.focus(); return; }
  if (action === 'rescan') { sfx.select(); await rescan(); return toast(`Biblioteca atualizada: ${plural(state.report.totalGames, 'jogo', 'jogos')}`); }
  if (action.startsWith('toggle:')) {
    const k = action.slice(7);
    const cur = ['intro', 'gameMode', 'boostGame', 'autoArt', 'themeMusic'].includes(k) ? state.config.settings[k] !== false : state.config.settings[k];
    await saveCfg({ settings: { [k]: !cur } });
    document.body.classList.toggle('reduce-motion', !!state.config.settings.reduceMotion);
    sfx.select(); render();
    if (k === 'themeMusic') theme.applyVolume();
  }
}

async function rescan() {
  const res = await api.scan();
  state.games = res.games; state.report = res.report;
  render();
}

const titleFromExe = (exe) => exe.split(/[\\/]/).pop().replace(/\.(exe|bat|lnk|url)$/i, '').replace(/[-_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

async function addGame() {
  sfx.select();
  const exe = await api.pickExe();
  if (!exe) return;
  const title = titleFromExe(exe);
  const id = 'custom:' + Date.now().toString(36);
  await saveCfg({ custom: [...state.config.custom, { id, title, exe }] });
  await rescan();
  toast(`“${title}” adicionado`);
  state.tab = 'library'; state.filter = 'all'; render();
  openModal(gameById(id), { rename: true });
  if (state.config.settings.autoArt !== false) runArt({ ids: [id] }, { quiet: true });
}

async function addFolder() {
  sfx.select();
  const dir = await api.pickFolder();
  if (!dir) return;
  if ((state.config.folders || []).some((f) => f.toLowerCase() === dir.toLowerCase())) return toast('Essa pasta já está na lista');
  const before = state.games.filter((g) => g.kind === 'game').length;
  await saveCfg({ folders: [...(state.config.folders || []), dir] });
  await rescan();
  const found = state.games.filter((g) => g.kind === 'game').length - before;
  toast(found > 0 ? `${plural(found, 'jogo novo', 'jogos novos')} na pasta` : 'Nenhum jogo confirmado: veja “Precisam de cadastro manual”');
  if (found > 0 && state.config.settings.autoArt !== false) runArt({}, { quiet: true });
}

async function pendingAction(spec) {
  const [kind, i, j] = spec.split(':');
  const p = state.report.pending[+i];
  if (!p) return;
  const id = 'custom:' + Date.now().toString(36);
  if (kind === 'ignore') {
    await saveCfg({ ignored: [...(state.config.ignored || []), p.id] });
    sfx.back(); await rescan(); return toast(`“${p.title}” ignorado`);
  }
  let entry = null;
  if (kind === 'add' && p.url) entry = { id, title: p.title, url: p.url, storeKey: p.storeKey };
  if (kind === 'cand') entry = { id, title: p.title, exe: p.candidates[+j] };
  if (kind === 'pick') { const exe = await api.pickExe(); if (!exe) return; entry = { id, title: p.title, exe }; }
  if (!entry) return;
  if (entry.exe) entry.cwd = entry.exe.replace(/[\\/][^\\/]+$/, '');
  await saveCfg({ custom: [...state.config.custom, entry], ignored: [...(state.config.ignored || []), p.id] });
  sfx.select(); await rescan(); toast(`“${p.title}” adicionado à biblioteca`);
  if (state.config.settings.autoArt !== false) runArt({ ids: [id] }, { quiet: true });
}

async function toggleFav(g) {
  if (!g) return;
  const favs = isFav(g) ? state.config.favorites.filter((x) => x !== g.id) : [...state.config.favorites, g.id];
  await saveCfg({ favorites: favs });
  sfx.fav(); toast(isFav(g) ? `${g.title} nos favoritos` : 'Removido dos favoritos');
  state.heroId = null; render();
}

// ---------------------------------------------------------------- banners automáticos
async function runArt(opts = {}, { quiet = false } = {}) {
  document.body.classList.add('art-loading');
  if (!quiet) toast('Procurando banners…');
  let res;
  try { res = await api.autoArt(opts); } catch { res = { added: [], failed: [], checked: 0 }; }
  document.body.classList.remove('art-loading');
  if (res.added.length) {
    const keep = state.focusKey, modal = state.modalGame?.id;
    state.heroId = null;
    const r = await api.scan(); state.games = r.games; state.report = r.report;
    if (modal) openModal(gameById(modal)); else { state.focusKey = keep; render(); }
    toast(`Banner adicionado: ${res.added.map((a) => a.title).join(', ')}`);
  } else if (!quiet) {
    toast(res.checked ? `Nenhum banner encontrado para ${res.failed.join(', ')}` : 'Todos os jogos já têm banner');
  }
  // Jogos novos também ganham música de tema (só os que ainda não têm).
  if (!opts.force) runMusic({ ids: opts.ids || null }, { quiet: true });
  return res;
}

async function runMusic(opts = {}, { quiet = true } = {}) {
  if (state.config?.settings.themeMusic === false) return;
  let res;
  try { res = await api.autoMusic(opts); } catch { return; }
  if (res.added.length) {
    const r = await api.scan(); state.games = r.games; state.report = r.report;
    theme.want(themeFor(current()), 200);
    if (!quiet) toast(`Música adicionada: ${res.added.join(', ')}`);
  } else if (!quiet) toast(res.checked ? `Sem trailer com música para: ${res.failed.join(', ')}` : 'Todos os jogos já têm música');
}

// ---------------------------------------------------------------- iniciar jogo
async function launch(g, el) {
  if (!g || state.launching) return;
  if (g.missing) return toast('Executável não encontrado. Edite ou remova este jogo.', true);
  state.launching = true;
  theme.stop(350);
  el?.classList.add('launch-pulse');
  sfx.launch();
  const L = $('#launching');
  const r = (el || document.body).getBoundingClientRect();
  L.style.setProperty('--lx', `${r.left + r.width / 2}px`);
  L.style.setProperty('--ly', `${r.top + r.height / 2}px`);
  const art = g.hero || g.cover;
  $('.launch-art', L).style.backgroundImage = art ? `url('${art}')` : '';
  $('.launch-art', L).innerHTML = art ? '' : genCover(g);
  $('.launch-text strong', L).textContent = g.title;
  $('.launch-text small', L).textContent = g.kind === 'app' ? 'Abrindo' : 'Iniciando';
  L.classList.remove('out'); L.hidden = false;
  const res = await api.launch(g);
  if (!res.ok) {
    L.hidden = true; state.launching = false; el?.classList.remove('launch-pulse');
    return toast('Não foi possível iniciar: ' + res.error, true);
  }
  state.config = await api.getConfig();
  setTimeout(() => {
    L.classList.add('out');
    setTimeout(() => { L.hidden = true; L.classList.remove('out'); state.launching = false; render(); }, 450);
  }, 2400);
}

// ---------------------------------------------------------------- página do jogo
function openModal(g, { rename = false } = {}) {
  if (!g) return;
  sfx.select();
  state.modalReturnKey = state.focusKey;
  state.modalGame = g;
  const m = $('#modal');
  const s = stats(g);
  const art = g.hero || g.cover;
  $('.sheet-art', m).style.backgroundImage = art ? `url('${art}')` : '';
  $('.sheet-art', m).innerHTML = art ? '' : genCover(g);
  $('.modal-source', m).outerHTML = `<span class="chip ${g.origin === 'VODKA' ? 'blue' : ''} modal-source">${esc(originOf(g))}${g.missing ? ', não encontrado' : ''}</span>`;
  $('#modal-title').textContent = g.title;
  const tracked = g.launch?.type === 'exe';
  $('.modal-stats', m).innerHTML = `
    <div><dt>Sessões</dt><dd>${s.plays || 0}</dd></div>
    <div><dt>Última vez</dt><dd>${esc(ago(s.lastPlayed))}</dd></div>
    <div><dt>Tempo de jogo</dt><dd>${tracked ? playtime(s.playtime) : '—'}</dd></div>
    <div><dt>Favorito</dt><dd>${isFav(g) ? 'Sim' : 'Não'}</dd></div>`;
  const where = g.launch?.type === 'url' ? g.launch.url : g.launch?.exe;
  $('.modal-info', m).innerHTML = `
    <div><dt>Origem</dt><dd>${esc(originOf(g))}</dd></div>
    ${g.folder ? `<div><dt>Pasta do jogo</dt><dd>${esc(g.folder)}</dd></div>` : ''}
    ${g.music ? `<div><dt>Música</dt><dd>${esc(g.musicSource === 'Arquivo' ? 'Arquivo seu' : `Trailer oficial (${g.musicSource})`)}${g.musicName ? `, ${esc(g.musicName)}` : ''}</dd></div>` : ''}
    ${g.artSource ? `<div><dt>Banner</dt><dd>Baixado automaticamente (${esc(g.artSource)})</dd></div>` : ''}
    ${where ? `<div><dt>Inicia por</dt><dd>${esc(where)}</dd></div>` : ''}`;
  const custom = g.source === 'custom';
  const b = (key, icon, label, cls = '') => `<button class="btn ${cls}" data-nav data-key="m:${key}" data-modal="${key}">${ICON[icon]}${label}</button>`;
  $('.modal-actions', m).innerHTML = [
    b('play', 'play', g.kind === 'app' ? 'Abrir' : 'Jogar agora', 'primary'),
    b('fav', 'star', isFav(g) ? 'Desfavoritar' : 'Favoritar', isFav(g) ? 'on' : ''),
    g.folder ? b('folder', 'folder', 'Abrir pasta') : '',
    custom ? b('rename', 'edit', 'Renomear') : '',
    custom ? b('cover', 'image', 'Trocar capa') : '',
    !g.customArt && g.kind === 'game' ? b('art', 'wand', g.artSource ? 'Buscar outro banner' : 'Buscar banner') : '',
    g.artSource ? b('artclear', 'trash', 'Remover banner') : '',
    g.kind === 'game' ? b('music', 'music', g.music ? 'Trocar música' : 'Escolher música') : '',
    g.kind === 'game' && !g.music ? b('musicfind', 'wand', 'Buscar música') : '',
    g.music ? b('musicclear', 'trash', 'Remover música') : '',
    b('hide', isHidden(g) ? 'eye' : 'eyeOff', isHidden(g) ? 'Mostrar' : 'Ocultar'),
    custom ? b('remove', 'trash', 'Remover', 'danger') : '',
  ].join('');
  $('#rename').hidden = true; $('#modal-title').hidden = false;
  m.hidden = false;
  $('.focus')?.classList.remove('focus'); state.focusKey = null;
  if (rename) startRename(); else setFocus($('[data-key="m:play"]'), { sound: false });
}

function closeModal() {
  if (!state.modalGame) return;
  sfx.back();
  state.modalGame = null;
  $('#modal').hidden = true;
  state.focusKey = state.modalReturnKey;
  render();
}

function startRename() {
  const input = $('#rename');
  input.value = state.modalGame.title; input.dataset.key = 'm:rename-input';
  input.hidden = false; $('#modal-title').hidden = true;
  setFocus(input, { sound: false });
  input.focus(); input.select();
}

async function commitRename() {
  const g = state.modalGame; const v = $('#rename').value.trim();
  if (!g || !v) return;
  await saveCfg({ custom: state.config.custom.map((c) => (c.id === g.id ? { ...c, title: v } : c)) });
  await rescan();
  openModal(gameById(g.id));
  toast('Nome atualizado');
  // Nome novo pode bater com a loja: tenta o banner de novo se o jogo ainda não tem arte.
  const ng = gameById(g.id);
  if (ng && !ng.cover && state.config.settings.autoArt !== false) runArt({ ids: [ng.id] }, { quiet: true });
}

async function modalAction(a) {
  const g = state.modalGame;
  if (!g) return;
  if (a === 'play') { const ret = state.modalReturnKey; closeModal(); return launch(g, $(`[data-key="${CSS.escape(ret || '')}"]`)); }
  if (a === 'fav') { await toggleFav(g); return openModal(gameById(g.id)); }
  if (a === 'folder') { const err = await api.openFolder(g.folder); return err ? toast(err, true) : sfx.select(); }
  if (a === 'rename') return startRename();
  if (a === 'art') { sfx.select(); return runArt({ ids: [g.id], force: true }); }
  if (a === 'music') {
    const m = await api.pickMusic(g.id);
    if (!m) return;
    theme.stop(200); await rescan(); openModal(gameById(g.id));
    theme.want(gameById(g.id), 100);
    return toast(`Música de ${g.title}: ${m.name}`);
  }
  if (a === 'musicfind') {
    toast('Procurando música…');
    const r = await api.autoMusic({ ids: [g.id], force: true });
    await rescan(); openModal(gameById(g.id));
    if (r.added.length) { theme.want(gameById(g.id), 100); return toast('Música adicionada (trailer oficial)'); }
    return toast('Não achei música para este jogo. Use "Escolher música" para usar um arquivo seu.');
  }
  if (a === 'musicclear') { theme.stop(300); state.config = await api.clearMusic(g.id); await rescan(); openModal(gameById(g.id)); return toast('Música removida'); }
  if (a === 'artclear') { state.config = await api.clearArt(g.id); state.heroId = null; await rescan(); openModal(gameById(g.id)); return toast('Banner removido'); }
  if (a === 'cover') {
    const img = await api.pickImage();
    if (!img) return;
    await saveCfg({ custom: state.config.custom.map((c) => (c.id === g.id ? { ...c, cover: img, hero: img } : c)) });
    state.heroId = null;
    await rescan(); openModal(gameById(g.id)); return toast('Capa atualizada');
  }
  if (a === 'hide') {
    const hidden = isHidden(g) ? state.config.hidden.filter((x) => x !== g.id) : [...state.config.hidden, g.id];
    await saveCfg({ hidden });
    toast(isHidden(g) ? 'Jogo ocultado (veja em Configurações)' : 'Jogo visível novamente');
    state.heroId = null;
    return closeModal();
  }
  if (a === 'remove') {
    const btn = $('[data-key="m:remove"]');
    if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.lastChild.textContent = 'Confirmar remoção'; return sfx.error(); }
    await saveCfg({ custom: state.config.custom.filter((c) => c.id !== g.id) });
    state.heroId = null;
    await rescan(); closeModal(); return toast('Jogo removido do Benevol (os arquivos não foram apagados)');
  }
}

// ---------------------------------------------------------------- voltar
function back() {
  if (state.launching) return;
  const el = current();
  if (document.activeElement?.id === 'search' && !state.query) { document.activeElement.blur(); return; }
  if (state.modalGame) {
    if (!$('#rename').hidden && el?.id === 'rename') { $('#rename').hidden = true; $('#modal-title').hidden = false; return setFocus($('[data-key="m:play"]')); }
    return closeModal();
  }
  if (el?.id === 'search' && state.query) { state.query = ''; el.value = ''; sfx.back(); return render(); }
  if (el?.closest('.rail') || el?.closest('.topbar')) { sfx.back(); const b = state.lastMainKey && $(`[data-key="${CSS.escape(state.lastMainKey)}"]`); return setFocus(b || $('.card'), { sound: false }); }
  if (state.tab !== 'library') { sfx.back(); return setTab('library'); }
  if (state.filter !== 'all') { setFilter('all'); return setFocus($('.card') || current(), { sound: false }); }
  const first = $('.card');
  if (first && first !== el) { sfx.back(); setFocus(first, { sound: false }); }
}

// ---------------------------------------------------------------- dicas de controle
function updateHints() {
  const pad = state.input === 'pad';
  const k = (kb, p, label) => `<span class="hint">${pad ? `<span class="glyph ${p.length > 1 ? 'sh' : p.toLowerCase()}">${p}</span>` : `<span class="key">${kb}</span>`}${label}</span>`;
  const el = current();
  let h;
  if (state.modalGame) h = [k('Enter', 'A', 'Selecionar'), k('Esc', 'B', 'Fechar')];
  else if (el?.dataset.id) h = [k('Enter', 'A', gameById(el.dataset.id)?.kind === 'app' ? 'Abrir' : 'Jogar'), k('I', 'X', 'Detalhes'), k('F', 'Y', 'Favoritar'), k('Q E', 'LB RB', 'Seções')];
  else h = [k('Enter', 'A', 'Selecionar'), k('Esc', 'B', 'Voltar'), k('Q E', 'LB RB', 'Seções')];
  $('#hints').innerHTML = h.join('');
}

function setInput(mode) {
  if (state.input === mode) return;
  state.input = mode;
  document.body.classList.toggle('input-pad', mode === 'pad');
  document.body.classList.toggle('pointer-hidden', mode !== 'mouse');
  updateHints();
}

// ---------------------------------------------------------------- teclado
const KEY_DIR = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };

document.addEventListener('keydown', (e) => {
  if (state.launching || !state.ready) return e.preventDefault();
  setInput('kb');
  const t = e.target;
  const inInput = t.tagName === 'INPUT';
  if (e.key === 'F11') { e.preventDefault(); return api.toggleFullscreen(); }
  if ((e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'f')) && !inInput) { e.preventDefault(); const s = $('#search'); setFocus(s); s.focus(); return; }

  if (inInput) {
    if (e.key === 'Enter') { e.preventDefault(); if (t.id === 'rename') return commitRename();
      if (t.id === 'sgdb') { const v = t.value.trim(); saveCfg({ settings: { sgdbKey: v } }).then(() => { toast(v ? 'Chave do SteamGridDB salva' : 'Chave removida'); t.blur(); }); return; } t.blur(); const first = $('.card'); if (first) setFocus(first); return; }
    if (e.key === 'Escape') { e.preventDefault(); if (t.id === 'search' && !state.query) { t.blur(); return; } return back(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Tab') { e.preventDefault(); t.blur(); return move(e.key === 'ArrowUp' ? 'up' : 'down'); }
    return;
  }
  const dir = KEY_DIR[e.key];
  if (dir) { e.preventDefault(); return move(dir); }
  if (e.key === 'Tab') { e.preventDefault(); return move(e.shiftKey ? 'left' : 'right'); }
  switch (e.key) {
    case 'Enter': case ' ': e.preventDefault(); return activate();
    case 'Escape': case 'Backspace': e.preventDefault(); return back();
    case 'f': case 'F': return state.modalGame ? null : toggleFav(focusedGame());
    case 'i': case 'I': return state.modalGame ? null : openModal(focusedGame());
    case 'q': case 'Q': case 'PageUp': return state.modalGame ? null : cycleTab(-1);
    case 'e': case 'E': case 'PageDown': return state.modalGame ? null : cycleTab(1);
  }
});
function focusedGame() {
  const c = current();
  return gameById(c?.dataset.id || c?.dataset.play || c?.dataset.info || c?.dataset.favbtn);
}

$('#search').addEventListener('input', (e) => {
  state.query = e.target.value;
  if (state.tab === 'settings') state.tab = 'library';
  const keep = state.focusKey;
  $('#view-library').hidden = false; $('#view-settings').hidden = true;
  $$('.rail-btn[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  renderLibrary();
  state.focusKey = keep;
});
$('#search').dataset.key = 'search';

// Topo fica sólido ao rolar.
$('#main').addEventListener('scroll', () => document.body.classList.toggle('scrolled', $('#main').scrollTop > 40), { passive: true });

// ---------------------------------------------------------------- mouse
document.addEventListener('mousemove', (e) => {
  if (Math.abs(e.movementX) + Math.abs(e.movementY) < 3) return;
  setInput('mouse');
  const el = e.target.closest?.('[data-nav]');
  if (el && !state.modalGame === !el.closest('#modal') && el.tagName !== 'INPUT') setFocus(el, { sound: false, scroll: false });
});
$('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal') closeModal(); });

// ---------------------------------------------------------------- controle (Gamepad API)
const pad = { prev: [], held: null, heldAt: 0, lastRepeat: 0, focused: true };
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

function padName(id) {
  if (/xbox|xinput|045e/i.test(id)) return 'Controle Xbox';
  if (/dualsense|0ce6/i.test(id)) return 'DualSense';
  if (/dualshock|wireless controller|054c/i.test(id)) return 'Controle PlayStation';
  if (/057e|pro controller/i.test(id)) return 'Controle Switch Pro';
  return 'Controle conectado';
}
function updatePadStatus() {
  const gp = [...navigator.getGamepads()].find(Boolean);
  $('#pad-status').classList.toggle('on', !!gp);
  $('#pad-name').textContent = gp ? padName(gp.id) : 'Sem controle';
}
window.addEventListener('gamepadconnected', (e) => { updatePadStatus(); toast(`${padName(e.gamepad.id)} conectado`); setInput('pad'); });
window.addEventListener('gamepaddisconnected', () => { updatePadStatus(); pad.prev = []; pad.held = null; toast('Controle desconectado'); setInput('kb'); });

function padLoop(now) {
  requestAnimationFrame(padLoop);
  if (!pad.focused || document.hidden || !state.ready) return;
  const gp = [...navigator.getGamepads()].find(Boolean);
  if (!gp) return;
  const b = gp.buttons.map((x) => x.pressed || x.value > 0.5);
  const pressed = (i) => b[i] && !pad.prev[i];
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  let dir = null;
  if (b[BTN.UP] || ay < -0.55) dir = 'up';
  else if (b[BTN.DOWN] || ay > 0.55) dir = 'down';
  else if (b[BTN.LEFT] || ax < -0.55) dir = 'left';
  else if (b[BTN.RIGHT] || ax > 0.55) dir = 'right';
  if (b.some(Boolean) || dir) setInput('pad');

  if (!state.launching) {
    if (dir) {
      if (dir !== pad.held) { pad.held = dir; pad.heldAt = now; pad.lastRepeat = now; move(dir); }
      else if (now - pad.heldAt > 380 && now - pad.lastRepeat > (now - pad.heldAt > 1400 ? 60 : 100)) { pad.lastRepeat = now; move(dir); }
    } else pad.held = null;
    if (pressed(BTN.A)) { const el = current(); if (el?.id === 'rename') commitRename(); else activate(el); }
    if (pressed(BTN.B)) back();
    if (pressed(BTN.X) && !state.modalGame) openModal(focusedGame());
    if (pressed(BTN.Y) && !state.modalGame) toggleFav(focusedGame());
    if (pressed(BTN.LB) && !state.modalGame) cycleTab(-1);
    if (pressed(BTN.RB) && !state.modalGame) cycleTab(1);
    if (pressed(BTN.START) && !state.modalGame) setTab('settings');
    if (pressed(BTN.BACK) && !state.modalGame) setFilter('all');
  }
  pad.prev = b;
}

// ---------------------------------------------------------------- relógio
function tick() {
  const d = new Date();
  $('#clock').textContent = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  $('#date').textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' });
}

// ---------------------------------------------------------------- início
(async function init() {
  tick(); setInterval(tick, 10000);
  state.config = await api.getConfig();
  const showIntro = state.config.settings.intro !== false && !window.__noIntro;
  document.body.classList.toggle('reduce-motion', !!state.config.settings.reduceMotion);
  if (showIntro) Intro.start({ sounds: state.config.settings.sounds, reduced: !!state.config.settings.reduceMotion });
  Intro.progress(0.25, 'Lendo configurações');
  Intro.progress(0.45, 'Procurando jogos no PC');
  const res = await api.scan();
  state.games = res.games; state.report = res.report;
  Intro.progress(0.8, `${plural(res.report.totalGames, 'jogo encontrado', 'jogos encontrados')}`);
  document.body.classList.add('pointer-hidden');
  render();
  updatePadStatus();
  requestAnimationFrame(padLoop);

  const enter = () => { document.body.classList.remove('intro-on'); state.ready = true; restoreFocus(); };
  if (showIntro) { Intro.onDone(enter); setTimeout(() => Intro.setReady(), 150); }
  else { $('#intro').classList.add('gone'); enter(); }

  if (state.config.settings.autoArt !== false) setTimeout(() => runArt({}, { quiet: true }), showIntro ? 1500 : 300);
  else setTimeout(() => runMusic({}), showIntro ? 1500 : 300);

  api.onConfig((c) => { state.config = c; if (!state.modalGame && !state.launching) render(); });
  // Janela sem foco: pausa animações e a leitura do controle.
  api.onFocus((f) => { theme.setFocused(f); pad.focused = f; pad.prev = []; pad.held = null; document.body.classList.toggle('paused', !f); if (!f) api.trim(); });
})();
