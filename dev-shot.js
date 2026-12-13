// Uso apenas em desenvolvimento: BENEVOL_SHOT=<pasta> grava screenshots e um log de um roteiro de testes.
// BENEVOL_SHOT_MODE=intro grava sÃƒÂ³ os quadros da abertura.
const fs = require('fs');
const path = require('path');

module.exports = function devShot(win, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const wc = win.webContents;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => wc.executeJavaScript(code);
  const key = async (k, ms = 260) => { wc.sendInputEvent({ type: 'keyDown', keyCode: k }); wc.sendInputEvent({ type: 'char', keyCode: k }); wc.sendInputEvent({ type: 'keyUp', keyCode: k }); await wait(ms); };
  const shot = async (name) => { const img = await wc.capturePage(); fs.writeFileSync(path.join(outDir, name + '.png'), img.toPNG()); };
  const out = path.join(outDir, 'log.txt');
  const log = async (label) => fs.appendFileSync(out, `${label}: ${await js('document.querySelector(".focus")?.dataset.key')}\n`);
  const note = (s) => fs.appendFileSync(out, s + '\n');

  wc.on('console-message', (_e, level, msg) => { if (level >= 2) note(`[console ${level}] ${msg}`); });
  wc.once('did-finish-load', async () => {
    const t0 = Date.now();
    const at = async (ms, name) => { await wait(Math.max(0, ms - (Date.now() - t0))); await shot(name); };
    if (process.env.BENEVOL_SHOT_MODE === 'gamemode') {
      // Dispara um "jogo" de teste definido em BENEVOL_FAKE_GAME (JSON); o resto é observado por fora.
      await wait(9000);
      return js(`window.benevol.launch(${process.env.BENEVOL_FAKE_GAME})`);
    }
    if (process.env.BENEVOL_SHOT_MODE === 'dance') {
      // O simbionte com a música: foca um jogo com música e registra o que ele está "ouvindo".
      await wait(15000);
      const idx = await js(`[...document.querySelectorAll('#grid .card')].findIndex((c) => (state.games.find((g) => g.id === c.dataset.id) || {}).music)`);
      note('card com música: ' + idx);
      if (idx < 0) return js('window.benevol.quit()');
      await js(`setFocus(document.querySelectorAll('#grid .card')[${idx}])`);
      await wait(4000);
      for (let i = 0; i < 30; i++) {
        note(await js(`(() => { const r = window.BenevolMusic.read(), m = window.__symMus; return JSON.stringify({ raw: r && [r.bass, r.mid, r.high].map((x) => +x.toFixed(2)), vol: r && +r.vol.toFixed(2), on: +m.on.toFixed(2), b: +m.b.toFixed(2), m: +m.m.toFixed(2), h: +m.h.toFixed(2), k: +m.k.toFixed(2) }); })()`));
        if (i % 10 === 0) { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(outDir, 'dance' + i + '.png'), img.toPNG()); }
        await wait(90);
      }
      return js('window.benevol.quit()');
    }
    if (process.env.BENEVOL_SHOT_MODE === 'music') {
      // Espera a busca automática de músicas e mede a troca de música ao mudar o foco.
      await wait(+(process.env.BENEVOL_MUSIC_WAIT || 45000));
      const ids = await js(`[...document.querySelectorAll('#grid .card')].map((c) => c.dataset.id + '=' + (window.__g = 1, (state.games.find((g) => g.id === c.dataset.id) || {}).music ? 'música' : 'sem'))`).catch((e) => 'erro ' + e);
      note('músicas: ' + JSON.stringify(ids));
      for (const key of [1, 0, 2, 0]) {
        await js(`setFocus(document.querySelectorAll('#grid .card')[${key}])`);
        await wait(2600);
        note(`foco no card ${key}: ` + await js(`JSON.stringify({ foco: document.querySelector('.focus')?.getAttribute('aria-label'), tocando: theme.id, vol: theme.cur && +theme.cur.volume.toFixed(2), tempo: theme.cur && +theme.cur.currentTime.toFixed(1), pausado: theme.cur ? theme.cur.paused : null, duracao: theme.cur && theme.cur.duration })`));
      }
      return js('window.benevol.quit()');
    }
    if (process.env.BENEVOL_SHOT_MODE === 'persist') {
      // Lista o que a biblioteca mostra (título + se a capa é imagem) e fecha como o botão de sair.
      await wait(10000);
      const cards = await js(`[...document.querySelectorAll('#grid .card')].map((c) => c.getAttribute('aria-label') + ' | capa=' + !!c.querySelector('.card-art img'))`);
      note('cards: ' + JSON.stringify(cards));
      const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(outDir, 'lib.png'), img.toPNG());
      return js('window.benevol.quit()');
    }
    if (process.env.BENEVOL_SHOT_MODE === 'fps') {
      // Mede a fluidez: quadros por segundo e quadros lentos enquanto o foco anda pelos cards.
      await wait(9000);
      const measure = (label, moving) => js(`new Promise((done) => {
        const t = [], cards = [...document.querySelectorAll('#grid .card')]; let i = 0, mv;
        if (${moving}) mv = setInterval(() => setFocus(cards[i++ % cards.length]), 350);
        const tick = (now) => { t.push(now); if (now - t[0] < 4000) requestAnimationFrame(tick); else { clearInterval(mv);
          const d = t.slice(1).map((v, k) => v - t[k]); d.sort((a, b) => a - b);
          done({ fps: +(d.length / ((t[t.length - 1] - t[0]) / 1000)).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), lentos: d.filter((x) => x > 20).length }); } };
        requestAnimationFrame(tick); })`).then((r) => note(label + ': ' + JSON.stringify(r)));
      await measure('parado', false); await measure('navegando', true);
      await shot('fps'); return js('window.benevol.quit()');
    }
    if (process.env.BENEVOL_SHOT_MODE === 'intro') {
      for (const [ms, n] of [[1100, 'i01'], [1700, 'i02'], [2300, 'i03'], [2760, 'i04'], [4500, 'i05'], [6300, 'i06'], [6950, 'i07'], [7150, 'i08'], [8400, 'i09'], [8900, 'i10'], [9500, 'i11'], [10400, 'i12'], [11000, 'i13'], [11700, 'i14'], [13800, 'i15']]) await at(ms, n);
      return win.destroy();
    }
    await wait(8000);
    await shot('01-home'); await log('home');

    // Foco: tempo atÃƒÂ© o .focus mudar e se os vizinhos se movem.
    const r = await js(`(async () => {
      const cards = [...document.querySelectorAll('.card')];
      const before = cards.map((c) => c.offsetLeft + ',' + c.offsetTop).join('|');
      const t = performance.now();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await new Promise(requestAnimationFrame);
      const dt = performance.now() - t;
      const after = cards.map((c) => c.offsetLeft + ',' + c.offsetTop).join('|');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      const dur = getComputedStyle(document.querySelector('.card-art')).transitionDuration;
      return 'cards=' + cards.length + ' focusFrame=' + dt.toFixed(1) + 'ms layoutStable=' + (before === after) + ' transition=' + dur;
    })()`);
    note('focus metrics: ' + r);

    // Troca rÃƒÂ¡pida de foco.
    await js(`for (let i = 0; i < 31; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: i % 2 ? 'ArrowLeft' : 'ArrowRight', bubbles: true }))`);
    await wait(500); await log('after 31 rapid moves');

    await key('Up'); await log('up -> filters'); await key('Up', 500); await shot('02-hero-play'); await log('up -> hero');
    await key('Down'); await key('Down'); await log('down x2 (back to card)');
    await key('I', 500); await shot('03-details'); await log('details open');
    await key('Escape', 400); await log('details closed (focus restored)');
    await key('E', 600); await shot('04-apps'); await log('tab apps');
    await key('E', 600); await shot('05-settings'); await log('tab settings');
    for (let i = 0; i < 4; i++) await key('Down');
    await shot('06-settings-nav'); await log('settings down x4');
    await key('Q'); await key('Q', 600); await log('back to library');
    await key('/'); for (const c of 'gta') await key(c, 120); await wait(300); await shot('07-filter'); await log('search gta');
    await key('Return', 400); await log('enter from search');
    await key('Escape'); await key('Escape', 400); await log('escape x2');

    // Controle simulado: conectar, D-pad, RB, LB, X, B, desconectar.
    await js(`(() => {
      const mk = () => ({ id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)', index: 0, connected: true, axes: [0,0,0,0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
      window.__gp = mk(); window.__gpOn = true;
      navigator.getGamepads = () => [window.__gpOn ? window.__gp : null];
      const ev = new Event('gamepadconnected'); ev.gamepad = window.__gp; window.dispatchEvent(ev);
      window.__press = async (i) => { window.__gp.buttons[i] = { pressed: true, value: 1 }; await new Promise((r) => setTimeout(r, 80)); window.__gp.buttons[i] = { pressed: false, value: 0 }; await new Promise((r) => setTimeout(r, 120)); };
    })()`);
    await wait(500); note('pad status after connect: ' + await js('document.querySelector("#pad-name").textContent'));
    await shot('08-pad-connected');
    await js('__press(15)'); await wait(300); await log('pad dpad right');
    await js('__press(5)'); await wait(600); await log('pad RB');
    await js('__press(4)'); await wait(600); await log('pad LB');
    await js('__press(2)'); await wait(500); await log('pad X (details)'); await shot('09-pad-details');
    await js('__press(1)'); await wait(500); await log('pad B (close)');
    await js(`window.__gpOn = false; { const ev = new Event('gamepaddisconnected'); ev.gamepad = window.__gp; window.dispatchEvent(ev); }`);
    await wait(400); note('pad status after disconnect: ' + await js('document.querySelector("#pad-name").textContent'));

    if (!win.isFullScreen()) {
      for (const [w, h] of [[1280, 720], [1024, 640], [1920, 1080]]) { win.setSize(w, h); await wait(700); await shot(`10-size-${w}x${h}`); }
      note('no horizontal overflow: ' + await js('document.documentElement.scrollWidth <= innerWidth'));
    }
    note('done');
    win.destroy();
  });
};
