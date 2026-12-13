// Benevol - processo principal (janela, configuração, inicialização de jogos).
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const os = require('os');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { scanAll } = require('./scanner');
const { findArt } = require('./art');
const { pathToFileURL } = require('url');

app.setName('Benevol');
app.setAppUserModelId('com.benevol.launcher');
// Dados do usuário em %APPDATA%\Benevol.
app.setPath('userData', path.join(app.getPath('appData'), 'Benevol'));
if (!app.requestSingleInstanceLock()) { app.quit(); }

// Menos RAM: orçamento menor de memória de GPU para blocos/texturas e heap de JS limitado (o launcher é leve).
app.commandLine.appendSwitch('force-gpu-mem-available-mb', '384');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=192');
const AUTOSTART = process.argv.includes('--autostart');

const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');
const SEED_PATH = path.join(__dirname, 'seed.json');

const DEFAULT_CONFIG = {
  custom: [],          // jogos adicionados pelo usuário
  favorites: [],
  hidden: [],
  stats: {},           // id -> { plays, lastPlayed, playtime (s) }
  folders: [],         // pastas portáteis escolhidas pelo usuário
  ignored: [],         // pendências/descobertas que o usuário dispensou
  art: {},             // id -> banners baixados automaticamente { source, cover, hero, logo }
  settings: { sounds: true, minimizeOnLaunch: true, fullscreen: true, startWithWindows: false, showHidden: false, autoArt: true, gameMode: true, boostGame: true, themeMusic: true, themeVolume: 0.35 },
};

function loadConfig() {
  let raw = null;
  try { raw = fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, ''); } catch {}
  if (raw !== null) {
    try {
      const c = JSON.parse(raw);
      return { ...DEFAULT_CONFIG, ...c, settings: { ...DEFAULT_CONFIG.settings, ...c.settings } };
    } catch {
      // Arquivo existe mas está ilegível: guarda uma cópia antes de recomeçar, nunca apaga dados em silêncio.
      try { fs.copyFileSync(CONFIG_PATH, CONFIG_PATH.replace(/\.json$/, `.corrompido-${Date.now()}.json`)); } catch {}
    }
  }
  {
    // Primeira execução: aplica seed.json (jogos pré-cadastrados), se existir.
    const cfg = structuredClone(DEFAULT_CONFIG);
    try { Object.assign(cfg, JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'))); } catch {}
    saveConfig(cfg);
    return cfg;
  }
}

function saveConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  const tmp = CONFIG_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
  fs.renameSync(tmp, CONFIG_PATH);
}

let config = loadConfig();
let win;
const iconCache = new Map();

function createWindow({ resume = false } = {}) {
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1100, minHeight: 640,
    backgroundColor: '#050608',
    frame: false,
    fullscreen: !!config.settings.fullscreen,
    show: false,
    title: 'Benevol',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.setMenu(null);
  if (process.env.BENEVOL_SHOT && !global.__shotStarted) {
    global.__shotStarted = true;
    const [w, h] = (process.env.BENEVOL_SIZE || '1600x900').split('x').map(Number);
    if (process.env.BENEVOL_SHOT_FULL) win.setFullScreen(true); else { win.setFullScreen(false); win.setSize(w, h); }
    require('./dev-shot')(win, process.env.BENEVOL_SHOT);
  }
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), resume ? { query: { resume: '1' } } : undefined);
  win.once('ready-to-show', () => {
    win.show(); win.focus();
    // Ao ligar o PC, outros apps abrem junto e roubam o foco: segura o Benevol na frente por alguns segundos.
    // Ao ligar o PC ou ao voltar de um jogo, outros apps podem ficar na frente: segura o Benevol na frente por alguns segundos.
    if (AUTOSTART || resume) { win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); setTimeout(() => { if (win) { win.setAlwaysOnTop(false); win.focus(); } }, resume ? 2500 : 6000); }
  });
  win.on('focus', () => win.webContents.send('window-focus', true));
  win.on('blur', () => win.webContents.send('window-focus', false));
}

app.on('second-instance', () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); });
app.whenReady().then(() => {
  if (RESUME) finishSession();
  else if (config.session) { delete config.session; saveConfig(config); } // sessão antiga sem vigia: descarta
  createWindow({ resume: RESUME });
  // Mantém a entrada de inicialização atualizada (com --autostart) se a opção estiver ligada.
  if (config.settings.startWithWindows && !process.env.BENEVOL_SHOT) registerLogin(true);
});
app.on('window-all-closed', () => { if (!suspended) app.quit(); });

function registerLogin(on) {
  app.setLoginItemSettings({ openAtLogin: !!on, path: process.execPath, args: app.isPackaged ? ['--autostart'] : [path.resolve(__dirname), '--autostart'] });
}

// ---------------------------------------------------------------- modo jogo
// Ao iniciar um jogo, o Benevol se encerra por completo (0 MB de RAM durante o jogo).
// Um vigia mínimo (cmd.exe, poucos MB) espera o jogo fechar e reabre o Benevol direto na biblioteca.
let suspended = false;
const PRIO = os.constants.priority;
const RESUME = process.argv.includes('--resume');

function gameExeNames(game) {
  let exe = game.launch?.exe;
  // Atalho (.lnk): acompanha a pasta do programa de verdade, não a Área de Trabalho.
  if (exe && /\.lnk$/i.test(exe)) { try { exe = shell.readShortcutLink(exe).target; } catch { exe = null; } }
  const dirs = [game.folder, game.runtimeFolder, exe && path.dirname(exe)].filter((d) => d && fs.existsSync(d) && !/\\Desktop$/i.test(d));
  const names = new Set();
  const walk = (d, depth) => {
    let list; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      if (names.size > 300) return;
      if (e.isDirectory() && depth > 0) walk(path.join(d, e.name), depth - 1);
      else if (/\.exe$/i.test(e.name) && !/unins|setup|crash|report|helper|redist/i.test(e.name)) names.add(e.name); // nome exato: o findstr erra buscas múltiplas com /i
    }
  };
  dirs.forEach((d) => walk(d, 3));
  return [...names];
}

function suspendForGame(game, child) {
  if (!config.settings.gameMode) { if (config.settings.minimizeOnLaunch) win?.minimize(); return; }
  if (child?.pid && config.settings.boostGame) { try { os.setPriority(child.pid, PRIO.PRIORITY_HIGH); } catch {} }
  // Muitos jogos abrem por um "lançador" que inicia o executável real e fecha em segundos
  // (ex.: DBFighterZ.exe -> RED\Binaries\Win64\DRAGON_BALL_FighterZ.exe). Por isso o vigia acompanha
  // o processo iniciado E todos os .exe da pasta do jogo, e só considera o jogo fechado quando nenhum
  // deles aparece em duas checagens seguidas (~12 s).
  const names = gameExeNames(game);
  if (!names.length && !child?.pid) { win?.minimize(); return; } // sem como saber quando fecha
  const dir = app.getPath('userData');
  const jobFile = path.join(dir, 'gamewatch.json');
  fs.writeFileSync(jobFile, JSON.stringify({
    pid: child?.pid || null, names,
    relaunch: { exe: process.execPath, args: [...(app.isPackaged ? [] : [path.resolve(__dirname)]), '--resume'] },
  }));
  config.session = { id: game.id, started: Date.now(), tracked: true };
  saveConfig(config);
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
  for (const k of Object.keys(env)) if (k.startsWith('BENEVOL_')) delete env[k];
  spawn(process.execPath, [path.join(__dirname, 'gamewatch.js'), jobFile], { detached: true, windowsHide: true, stdio: 'ignore', env }).unref();
  suspended = true;
  app.quit();
}

// Voltando do modo jogo: soma o tempo da sessão (o vigia confere a cada ~6 s).
function finishSession() {
  const s = config.session;
  if (!s) return;
  delete config.session;
  const secs = Math.max(0, Math.round((Date.now() - s.started) / 1000) - 10); // desconta as checagens do vigia
  const cur = config.stats[s.id] || { plays: 1, lastPlayed: s.started, playtime: 0 };
  config.stats[s.id] = { ...cur, playtime: (cur.playtime || 0) + secs };
  saveConfig(config);
}

// ---------- IPC ----------
ipcMain.handle('library:scan', async () => {
  const { games, report } = scanAll(config);
  applyArt(games);
  applyMusic(games);
  // Ícone do executável para jogos sem arte (Epic/GOG/custom).
  await Promise.all(games.map(async (g) => {
    if (!g.iconExe || !fs.existsSync(g.iconExe)) return;
    if (!iconCache.has(g.iconExe)) {
      try { iconCache.set(g.iconExe, (await app.getFileIcon(g.iconExe, { size: 'large' })).toDataURL()); }
      catch { iconCache.set(g.iconExe, null); }
    }
    g.icon = iconCache.get(g.iconExe);
  }));
  return { games, report };
});

// ---------------------------------------------------------------- banners automáticos
const ART_DIR = path.join(app.getPath('userData'), 'art');
const MUSIC_DIR = path.join(app.getPath('userData'), 'music');
const { findMusic } = require('./music');
const fileHref = (p) => (p && fs.existsSync(p) ? pathToFileURL(p).href : null);
// Banners baixados só preenchem o que falta; capa escolhida pelo usuário sempre vence.
function applyArt(games) {
  for (const g of games) {
    const a = config.art?.[g.id];
    if (!a || g.customArt) continue;
    const cover = fileHref(a.cover), hero = fileHref(a.hero), logo = fileHref(a.logo);
    if (a.preferred) { if (cover || hero) g.cover = cover || hero; if (hero || cover) g.hero = hero || cover; if (logo) g.logo = logo; }
    if (!g.cover && (cover || hero)) g.cover = cover || hero;
    if (!g.hero && (hero || cover)) g.hero = hero || cover;
    if (!g.logo && logo) g.logo = logo;
    g.artSource = a.source;
  }
}
function applyMusic(games) {
  for (const g of games) {
    const m = config.music?.[g.id];
    const href = m && fileHref(m.file);
    if (href) { g.music = href; g.musicSource = m.source; g.musicName = m.name || null; }
  }
}
const needsArt = (g) => g.kind === 'game' && !g.customArt && !g.cover;
let artBusy = null;
ipcMain.handle('art:auto', (_e, { ids = null, force = false } = {}) => {
  if (artBusy) return artBusy;
  artBusy = (async () => {
    const { games } = scanAll(config);
    const targets = games.filter((g) => (ids ? ids.includes(g.id) : true) && !g.customArt && (force ? g.kind === 'game' && (ids || !g.cover) : needsArt(g) && !config.art?.[g.id]));
    const added = [], failed = [];
    for (const g of targets) {
      const art = await findArt(g, { artDir: ART_DIR, sgdbKey: config.settings.sgdbKey }).catch(() => null);
      if (art) { if (force && ids) art.preferred = true; config.art = { ...config.art, [g.id]: art }; added.push({ title: g.title, source: art.source }); }
      else failed.push(g.title);
    }
    if (added.length) saveConfig(config);
    return { added, failed, checked: targets.length };
  })().finally(() => { artBusy = null; });
  return artBusy;
});
// ---------------------------------------------------------------- música de tema
let musicBusy = null;
ipcMain.handle('music:auto', (_e, { ids = null, force = false, retry = false } = {}) => {
  if (musicBusy) return musicBusy;
  musicBusy = (async () => {
    const { games } = scanAll(config);
    const has = (g) => config.music?.[g.id] && fs.existsSync(config.music[g.id].file);
    const targets = games.filter((g) => g.kind === 'game' && (ids ? ids.includes(g.id) : true) && (force ? !config.music?.[g.id]?.custom : !has(g) && (retry || !config.musicMiss?.[g.id])));
    const added = [], failed = [];
    for (const g of targets) {
      const m = await findMusic(g, { musicDir: MUSIC_DIR }).catch(() => null);
      if (m) { config.music = { ...config.music, [g.id]: m }; if (config.musicMiss) delete config.musicMiss[g.id]; added.push(g.title); }
      else { failed.push(g.title); config.musicMiss = { ...config.musicMiss, [g.id]: Date.now() }; } // não busca de novo a cada abertura
    }
    if (targets.length) saveConfig(config);
    return { added, failed, checked: targets.length };
  })().finally(() => { musicBusy = null; });
  return musicBusy;
});
ipcMain.handle('music:pick', async (_e, id) => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a música de tema', properties: ['openFile'], filters: [{ name: 'Áudio', extensions: ['mp3', 'm4a', 'aac', 'ogg', 'opus', 'wav', 'flac', 'webm', 'mp4'] }] });
  if (r.canceled) return null;
  const src = r.filePaths[0];
  const dir = path.join(MUSIC_DIR, crypto.createHash('sha1').update(id).digest('hex').slice(0, 16));
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith('custom.')) try { fs.unlinkSync(path.join(dir, f)); } catch {}
  const file = path.join(dir, 'custom' + path.extname(src).toLowerCase());
  fs.copyFileSync(src, file); // cópia: continua funcionando se o arquivo original for movido
  config.music = { ...config.music, [id]: { source: 'Arquivo', name: path.basename(src, path.extname(src)), file, custom: true, at: Date.now() } };
  saveConfig(config);
  return config.music[id];
});
ipcMain.handle('music:clear', (_e, id) => {
  const m = config.music?.[id];
  if (m) { try { fs.unlinkSync(m.file); } catch {} delete config.music[id]; }
  config.musicMiss = { ...config.musicMiss, [id]: Date.now() }; // removida de propósito: não baixa de novo sozinha
  saveConfig(config);
  return config;
});

ipcMain.handle('art:clear', (_e, id) => {
  const a = config.art?.[id];
  if (a) { for (const f of [a.cover, a.hero, a.logo]) { try { if (f) fs.unlinkSync(f); } catch {} } delete config.art[id]; saveConfig(config); }
  return config;
});

ipcMain.handle('config:get', () => config);
ipcMain.handle('config:set', (_e, patch) => {
  config = { ...config, ...patch, settings: { ...config.settings, ...(patch.settings || {}) } };
  saveConfig(config);
  if (patch.settings && 'fullscreen' in patch.settings) win?.setFullScreen(!!patch.settings.fullscreen);
  if (patch.settings && 'startWithWindows' in patch.settings) {
    registerLogin(patch.settings.startWithWindows);
  }
  return config;
});

ipcMain.handle('game:launch', async (_e, game) => {
  const s = config.stats[game.id] || { plays: 0, lastPlayed: 0, playtime: 0 };
  config.stats[game.id] = { ...s, plays: s.plays + 1, lastPlayed: Date.now() };
  saveConfig(config);

  // Espera a animação de "Iniciando" terminar antes de liberar a RAM do launcher.
  const minimize = (child = null) => setTimeout(() => suspendForGame(game, child), 2700);
  const L = game.launch;
  try {
    if (L.type === 'url') {
      await shell.openExternal(L.url);
      minimize();
      return { ok: true };
    }
    if (!fs.existsSync(L.exe)) return { ok: false, error: 'Executável não encontrado: ' + L.exe };
    return await new Promise((resolve) => {
      const started = Date.now();
      const child = spawn(L.exe, L.args || [], { cwd: L.cwd || path.dirname(L.exe), detached: true, stdio: 'ignore', windowsHide: false });
      child.once('error', async () => {
        // Ex.: programa que exige administrador. ShellExecute mostra o prompt do UAC.
        const err = await shell.openPath(L.exe);
        if (err) return resolve({ ok: false, error: err });
        minimize();
        resolve({ ok: true, tracked: false });
      });
      child.once('spawn', () => {
        child.unref();
        minimize(child);
        resolve({ ok: true, tracked: true });
      });
      child.once('exit', () => {
        const secs = Math.round((Date.now() - started) / 1000);
        const cur = config.stats[game.id] || { plays: 1, lastPlayed: started, playtime: 0 };
        config.stats[game.id] = { ...cur, playtime: (cur.playtime || 0) + secs };
        saveConfig(config);
        win?.webContents.send('config-changed', config);
        if (win?.isMinimized()) { win.restore(); win.focus(); }
      });
    });
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

ipcMain.handle('dialog:pick-exe', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha o executável do jogo', properties: ['openFile'], filters: [{ name: 'Programas', extensions: ['exe', 'bat', 'lnk', 'url'] }] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('dialog:pick-folder', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta de jogos (portáteis)', properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('dialog:pick-image', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha uma imagem de capa', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('shell:open-folder', (_e, folder) => folder && fs.existsSync(folder) ? shell.openPath(folder) : 'Pasta não encontrada');
ipcMain.handle('window:minimize', () => win?.minimize());
ipcMain.handle('window:toggle-fullscreen', () => { if (!win) return false; win.setFullScreen(!win.isFullScreen()); return win.isFullScreen(); });
ipcMain.handle('app:quit', () => app.quit());
