// Benevol — descoberta de jogos.
// Só LÊ manifestos, registro, atalhos e pastas: nunca executa instaladores nem binários durante a busca.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

let readShortcutLink = null;
try { readShortcutLink = require('electron').shell.readShortcutLink; } catch {}

// ---------------------------------------------------------------- utilidades
const exists = (p) => { try { return !!p && fs.existsSync(p); } catch { return false; } };
const fileUrl = (p) => (exists(p) ? pathToFileURL(p).href : null);
const norm = (p) => (p ? path.normalize(p).toLowerCase().replace(/[\\/]+$/, '') : '');
// Lê texto em UTF-8 ou UTF-16 (atalhos .url da Epic vêm em UTF-16 LE com BOM).
const readText = (p) => {
  try {
    const b = fs.readFileSync(p);
    if (b[0] === 0xff && b[1] === 0xfe) return b.toString('utf16le').slice(1);
    return b.toString('utf8').replace(/^\uFEFF/, '');
  } catch { return null; }
};
const listDir = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; } };

function reg(args) {
  try { return execFileSync('reg', args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; }
}
function regValue(key, name) {
  const m = reg(['query', key, '/v', name]).match(new RegExp(`${name}\\s+REG_\\w+\\s+(.*)`));
  return m ? m[1].trim() : null;
}
// Divide a saída de "reg query /s" em blocos { key, values }.
function regTree(key) {
  const out = reg(['query', key, '/s']);
  return out.split(/\r?\n(?=HKEY_)/).filter(Boolean).map((block) => {
    const lines = block.split(/\r?\n/);
    const values = {};
    for (const l of lines.slice(1)) { const m = l.match(/^\s+(.+?)\s+REG_\w+\s+(.*)$/); if (m) values[m[1]] = m[2].trim(); }
    return { key: lines[0].trim(), values };
  });
}

// Arte de pacotes Xbox/GDK (MicrosoftGame.config): splash 16:9 e logos.
function xboxPackageInfo(dir) {
  const cfgPath = ['MicrosoftGame.config', 'MicrosoftGame.Config'].map((n) => path.join(dir, n)).find(exists);
  if (!cfgPath) return null;
  const xml = readText(cfgPath) || '';
  const attr = (tag, a) => xml.match(new RegExp(`<${tag}[^>]*\\s${a}="([^"]*)"`))?.[1] || null;
  const splash = attr('ShellVisuals', 'SplashScreenImage');
  const logo = attr('ShellVisuals', 'Square480x480Logo') || attr('ShellVisuals', 'Square150x150Logo');
  return {
    title: attr('ShellVisuals', 'DefaultDisplayName') || attr('Executable', 'OverrideDisplayName'),
    exe: attr('Executable', 'Name'),
    hero: splash ? fileUrl(path.join(dir, splash)) : null,
    cover: splash ? fileUrl(path.join(dir, splash)) : null,
    squareLogo: logo ? fileUrl(path.join(dir, logo)) : null,
  };
}

// ---------------------------------------------------------------- Steam
const STEAM_NON_GAMES = new Set(['228980', '1070560', '1391110', '1628350', '1493710', '1826330', '2180100', '2348590', '2805730', '250820']);
const STEAM_APPS = new Set(['431960' /* Wallpaper Engine */]);

function steamRoot() {
  const p = regValue('HKCU\\Software\\Valve\\Steam', 'SteamPath') || regValue('HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath');
  return p ? path.normalize(p) : null;
}
function steamArt(root, appid) {
  const cache = path.join(root, 'appcache', 'librarycache');
  const pick = (...names) => {
    for (const n of names) for (const c of [path.join(cache, appid, n), path.join(cache, `${appid}_${n}`)]) if (exists(c)) return pathToFileURL(c).href;
    return null;
  };
  const cdn = `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appid}`;
  return { cover: pick('header.jpg') || `${cdn}/header.jpg`, hero: pick('library_hero.jpg') || `${cdn}/library_hero.jpg`, logo: pick('logo.png') };
}
function scanSteam(root) {
  if (!root) return [];
  const libs = new Map([[norm(root), root]]);
  const vdf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf')) || '';
  for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) { const p = path.normalize(m[1].replace(/\\\\/g, '\\')); libs.set(norm(p), p); }
  const out = [];
  for (const lib of libs.values()) {
    const dir = path.join(lib, 'steamapps');
    for (const f of listDir(dir).map((d) => d.name).filter((n) => /^appmanifest_\d+\.acf$/.test(n))) {
      const acf = readText(path.join(dir, f)) || '';
      const appid = acf.match(/"appid"\s+"(\d+)"/)?.[1];
      const name = acf.match(/"name"\s+"([^"]+)"/)?.[1];
      const installdir = acf.match(/"installdir"\s+"([^"]+)"/)?.[1];
      if (!appid || !name || STEAM_NON_GAMES.has(appid)) continue;
      out.push({
        id: `steam:${appid}`, storeKey: `steam:${appid}`, title: name, source: 'steam', origin: 'Steam',
        kind: STEAM_APPS.has(appid) ? 'app' : 'game',
        launch: { type: 'url', url: `steam://rungameid/${appid}` },
        folder: installdir ? path.join(dir, 'common', installdir) : null,
        ...steamArt(root, appid),
      });
    }
  }
  return out;
}
// Jogos "fora da Steam" adicionados pelo usuário na Steam (shortcuts.vdf binário).
function scanSteamShortcuts(root) {
  if (!root) return [];
  const out = [];
  for (const user of listDir(path.join(root, 'userdata')).filter((d) => d.isDirectory())) {
    let buf; try { buf = fs.readFileSync(path.join(root, 'userdata', user.name, 'config', 'shortcuts.vdf')); } catch { continue; }
    const txt = buf.toString('latin1');
    for (const entry of txt.split(/\x00\d+\x00(?=\x02appid|\x01appname|\x01AppName)/i).slice(0)) {
      const name = entry.match(/\x01appname\x00([^\x00]*)\x00/i)?.[1];
      let exe = entry.match(/\x01exe\x00([^\x00]*)\x00/i)?.[1];
      const start = entry.match(/\x01StartDir\x00([^\x00]*)\x00/i)?.[1];
      if (!name || !exe) continue;
      exe = exe.replace(/^"|"$/g, '');
      if (!/\.exe$/i.test(exe)) continue;
      out.push({
        id: `steamsc:${norm(exe)}`, title: name, source: 'steam', origin: 'Steam (atalho)', kind: 'game',
        launch: { type: 'exe', exe, cwd: (start || '').replace(/^"|"$/g, '') || path.dirname(exe), args: [] },
        folder: path.dirname(exe), iconExe: exe, exeKey: norm(exe), missing: !exists(exe),
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- Epic Games
function scanEpic() {
  const dir = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests';
  const out = [];
  for (const f of listDir(dir).map((d) => d.name).filter((n) => n.endsWith('.item'))) {
    try {
      const m = JSON.parse(readText(path.join(dir, f)));
      if (!m.DisplayName || m.bIsIncompleteInstall) continue;
      if (Array.isArray(m.AppCategories) && !m.AppCategories.includes('games')) continue;
      const exe = m.InstallLocation && m.LaunchExecutable ? path.join(m.InstallLocation, m.LaunchExecutable) : null;
      const id = encodeURIComponent(`${m.CatalogNamespace}:${m.CatalogItemId}:${m.AppName}`);
      out.push({
        id: `epic:${m.AppName}`, storeKey: `epic:${m.AppName}`, title: m.DisplayName, source: 'epic', origin: 'Epic Games', kind: 'game',
        launch: { type: 'url', url: `com.epicgames.launcher://apps/${id}?action=launch&silent=true` },
        folder: m.InstallLocation || null, iconExe: exe, exeKey: norm(exe),
      });
    } catch {}
  }
  return out;
}

// ---------------------------------------------------------------- GOG
function scanGog() {
  return regTree('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games').filter((b) => b.values.gameName && b.values.exe && b.values.gameID).map(({ values: v }) => ({
    id: `gog:${v.gameID}`, storeKey: `gog:${v.gameID}`, title: v.gameName, source: 'gog', origin: 'GOG', kind: 'game',
    launch: { type: 'exe', exe: v.exe, cwd: v.workingDir || v.path || path.dirname(v.exe), args: [] },
    folder: v.path || path.dirname(v.exe), iconExe: v.exe, exeKey: norm(v.exe), missing: !exists(v.exe),
  }));
}

// ---------------------------------------------------------------- Xbox / Microsoft Store (pastas XboxGames)
function driveRoots() {
  const roots = [];
  for (let c = 67; c <= 90; c++) { const r = String.fromCharCode(c) + ':\\'; if (exists(r)) roots.push(r); }
  return roots;
}
function scanXbox(pending) {
  const out = [];
  for (const root of driveRoots()) {
    const base = path.join(root, 'XboxGames');
    for (const d of listDir(base).filter((x) => x.isDirectory() && x.name !== 'GameSave')) {
      const content = path.join(base, d.name, 'Content');
      const info = xboxPackageInfo(content);
      const exe = info?.exe ? path.join(content, info.exe) : null;
      if (!info || !exists(exe)) { pending.push({ id: `xbox:${d.name}`, title: d.name, reason: 'Pasta da Xbox sem executável identificável', folder: path.join(base, d.name), type: 'choose' }); continue; }
      out.push({
        id: `xbox:${norm(content)}`, title: info.title || d.name, source: 'xbox', origin: 'Xbox', kind: 'game',
        launch: { type: 'exe', exe, cwd: content, args: [] }, folder: content, iconExe: exe, exeKey: norm(exe),
        cover: info.cover, hero: info.hero,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- Ubisoft Connect
function scanUbisoft() {
  return regTree('HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs').map((b) => {
    const gid = b.key.split('\\').pop(); const dir = b.values.InstallDir;
    if (!/^\d+$/.test(gid) || !exists(dir)) return null;
    return { id: `ubisoft:${gid}`, storeKey: `ubisoft:${gid}`, title: path.basename(path.normalize(dir)), source: 'ubisoft', origin: 'Ubisoft', kind: 'game',
      launch: { type: 'url', url: `uplay://launch/${gid}/0` }, folder: dir };
  }).filter(Boolean);
}

// ---------------------------------------------------------------- Riot
const RIOT_TITLES = { league_of_legends: 'League of Legends', valorant: 'VALORANT', bacon: 'Legends of Runeterra', lion: '2XKO' };
function scanRiot() {
  const meta = 'C:\\ProgramData\\Riot Games\\Metadata';
  let client = null;
  try { client = JSON.parse(readText('C:\\ProgramData\\Riot Games\\RiotClientInstalls.json')).rc_default; } catch {}
  const out = [];
  for (const d of listDir(meta).filter((x) => x.isDirectory() && x.name.endsWith('.live'))) {
    const product = d.name.replace(/\.live$/, '');
    if (product === 'riot_client' || !RIOT_TITLES[product]) continue;
    const yaml = readText(path.join(meta, d.name, `${d.name}.product_settings.yaml`)) || '';
    const dir = yaml.match(/product_install_full_path:\s*"?([^"\r\n]+)"?/)?.[1];
    if (!exists(dir) || !exists(client)) continue;
    out.push({ id: `riot:${product}`, storeKey: `riot:${product}`, title: RIOT_TITLES[product], source: 'riot', origin: 'Riot', kind: 'game',
      launch: { type: 'exe', exe: client, args: [`--launch-product=${product}`, '--launch-patchline=live'], cwd: path.dirname(client) }, folder: dir, iconExe: client });
  }
  return out;
}

// ---------------------------------------------------------------- EA app (sem executável confiável -> pendente)
function scanEa(pending) {
  const seen = new Set();
  for (const key of ['HKLM\\SOFTWARE\\WOW6432Node\\EA Games', 'HKLM\\SOFTWARE\\EA Games', 'HKLM\\SOFTWARE\\WOW6432Node\\Origin Games']) {
    for (const b of regTree(key)) {
      const dir = b.values['Install Dir'] || b.values.InstallDir;
      if (!exists(dir) || seen.has(norm(dir))) continue;
      seen.add(norm(dir));
      pending.push({ id: `ea:${norm(dir)}`, title: b.values.DisplayName || path.basename(path.normalize(dir)), reason: 'Jogo da EA: escolha o executável', folder: dir, type: 'choose' });
    }
  }
}

// ---------------------------------------------------------------- VODKA (launcher de terceiros: lê a pasta do jogo da configuração dele)
function vodkaInfo(exe) {
  if (!/vodka(-launcher)?\.exe$/i.test(exe || '')) return null;
  let cfg = null;
  try { cfg = JSON.parse(readText(path.join(process.env.APPDATA || '', 'app.skuza.vodka', 'launcher-config.json'))); } catch {}
  const dir = cfg?.paths?.gameDir || cfg?.gameDir;
  const gameDir = dir && exists(dir) ? dir : null;
  return { gameDir, pkg: gameDir ? xboxPackageInfo(gameDir) : null };
}

// ---------------------------------------------------------------- atalhos reconhecíveis
const GAME_PATH_HINTS = [/\\steamapps\\common\\/i, /\\epic games\\(?!launcher)/i, /\\gog games\\/i, /\\xboxgames\\/i, /\\riot games\\/i, /\\ubisoft game launcher\\games\\/i, /\\ea games\\/i, /\\origin games\\/i, /^[a-z]:\\games\\/i, /\\my games\\/i];
function shortcutDirs() {
  const ad = process.env.APPDATA || '', pd = process.env.ProgramData || 'C:\\ProgramData', up = process.env.USERPROFILE || '', pub = process.env.PUBLIC || 'C:\\Users\\Public';
  return [path.join(up, 'Desktop'), path.join(up, 'OneDrive', 'Desktop'), path.join(pub, 'Desktop'),
    path.join(ad, 'Microsoft\\Windows\\Start Menu\\Programs'), path.join(pd, 'Microsoft\\Windows\\Start Menu\\Programs')];
}
function walk(dir, depth, fn) {
  for (const d of listDir(dir)) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { if (depth > 0) walk(p, depth - 1, fn); } else fn(p, d.name);
  }
}
function scanShortcuts() {
  const found = [];
  for (const dir of shortcutDirs()) {
    walk(dir, 3, (p, name) => {
      const title = name.replace(/\.(lnk|url)$/i, '');
      if (/\.url$/i.test(name)) {
        const url = (readText(p) || '').match(/^URL=(.+)$/m)?.[1]?.trim();
        if (!url) return;
        let m;
        if ((m = url.match(/^steam:\/\/rungameid\/(\d+)/i))) found.push({ title, file: p, storeKey: `steam:${m[1]}`, url });
        else if ((m = url.match(/^com\.epicgames\.launcher:\/\/apps\/([^?]+)/i))) {
          const parts = decodeURIComponent(m[1]).split(':');
          found.push({ title, file: p, storeKey: `epic:${parts[parts.length - 1]}`, url });
        }
      } else if (/\.lnk$/i.test(name) && readShortcutLink) {
        let t; try { t = readShortcutLink(p); } catch { return; }
        if (!t?.target || !/\.exe$/i.test(t.target)) return;
        if (/vodka(-launcher)?\.exe$/i.test(t.target) || GAME_PATH_HINTS.some((r) => r.test(t.target))) {
          found.push({ title, file: p, exe: t.target, args: t.args, cwd: t.cwd });
        }
      }
    });
  }
  return found;
}

// ---------------------------------------------------------------- pastas portáteis escolhidas pelo usuário
const EXE_EXCLUDE = /(unins|uninst|setup|install|redist|vcredist|vc_redist|dxsetup|directx|crash|reporter|helper|updater|update|launcherpatcher|easyanticheat|eac_|battleye|be_service|ue4prereq|dotnet|physx|oalinst|cefprocess|webhelper|7z|unitycrashhandler|crs-|quicksfv|notification)/i;
function exeCandidates(dir) {
  const list = [];
  walk(dir, 3, (p, name) => {
    if (!/\.exe$/i.test(name) || EXE_EXCLUDE.test(name)) return;
    let size = 0; try { size = fs.statSync(p).size; } catch {}
    list.push({ exe: p, name, size });
  });
  return list;
}
function pickExe(dir, title) {
  const pkg = xboxPackageInfo(dir);
  if (pkg?.exe && exists(path.join(dir, pkg.exe))) return { exe: path.join(dir, pkg.exe), pkg, confident: true, candidates: [] };
  const want = title.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cands = exeCandidates(dir).map((c) => {
    const base = c.name.toLowerCase().replace(/\.exe$/, '').replace(/[^a-z0-9]/g, '');
    const nameHit = want && base && (want.includes(base) || base.includes(want));
    const depth = path.relative(dir, c.exe).split(path.sep).length;
    return { ...c, score: (nameHit ? 1000 : 0) + Math.log10(c.size + 1) * 40 - depth * 15 + (/shipping|win64|x64/i.test(c.exe) ? 10 : 0) };
  }).sort((a, b) => b.score - a.score);
  const confident = cands.length === 1 || (cands[0] && cands[0].score >= 1000 && (!cands[1] || cands[1].score < 1000));
  return { exe: cands[0]?.exe || null, confident: !!confident, candidates: cands.slice(0, 5).map((c) => c.exe) };
}
function scanFolders(folders = [], pending, ignored) {
  const out = [];
  for (const root of folders) {
    if (!exists(root)) { pending.push({ id: `folder:${norm(root)}`, title: root, reason: 'Pasta não encontrada', type: 'info' }); continue; }
    // A pasta escolhida pode ser um jogo ou uma coleção de jogos (uma subpasta por jogo).
    const direct = listDir(root).some((d) => d.isFile() && /\.exe$/i.test(d.name) && !EXE_EXCLUDE.test(d.name)) || !!xboxPackageInfo(root);
    const gameDirs = direct ? [root] : listDir(root).filter((d) => d.isDirectory()).map((d) => path.join(root, d.name));
    for (const dir of gameDirs) {
      const pkg = xboxPackageInfo(dir);
      const title = pkg?.title || path.basename(dir).replace(/[._-]+/g, ' ').replace(/\s+v?\d+(\.\d+)+.*$/i, '').trim();
      const pick = pickExe(dir, title);
      const id = `folder:${norm(dir)}`;
      if (ignored.has(id)) continue;
      if (!pick.exe) continue;
      if (!pick.confident) { pending.push({ id, title, reason: 'Vários executáveis: escolha o certo', folder: dir, type: 'choose', candidates: pick.candidates }); continue; }
      out.push({ id, title, source: 'folder', origin: 'Pasta', kind: 'game', launch: { type: 'exe', exe: pick.exe, cwd: path.dirname(pick.exe), args: [] },
        folder: dir, iconExe: pick.exe, exeKey: norm(pick.exe), cover: pick.pkg?.cover || null, hero: pick.pkg?.hero || null });
    }
  }
  return out;
}

// ---------------------------------------------------------------- apps / lançadores
function scanApps(root) {
  const apps = [];
  const la = process.env.LOCALAPPDATA || '';
  const add = (id, title, exe, launch) => { if (exists(exe)) apps.push({ id, title, source: 'app', origin: 'App', kind: 'app', launch: launch || { type: 'exe', exe, cwd: path.dirname(exe), args: [] }, iconExe: exe, folder: path.dirname(exe), exeKey: norm(exe) }); };
  if (root) add('app:steam-bp', 'Steam Big Picture', path.join(root, 'steam.exe'), { type: 'url', url: 'steam://open/bigpicture' });
  const epic = [path.join(la, 'Epic Games', 'Launcher', 'EpicGamesLauncher.exe'), 'C:\\Program Files (x86)\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe', 'C:\\Program Files\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe'].find(exists);
  if (epic) add('app:epic', 'Epic Games', epic);
  const discord = path.join(la, 'Discord', 'Update.exe');
  if (exists(discord)) add('app:discord', 'Discord', discord, { type: 'exe', exe: discord, args: ['--processStart', 'Discord.exe'], cwd: path.dirname(discord) });
  return apps;
}

// ---------------------------------------------------------------- tudo junto
function scanAll(config = {}) {
  const pending = [];
  const ignored = new Set(config.ignored || []);
  const root = steamRoot();

  // 1) Entradas manuais primeiro: elas vencem duplicatas e preservam capa, favoritos e histórico.
  const manual = (config.custom || []).map((g) => {
    const vodka = g.exe ? vodkaInfo(g.exe) : null;
    const pkg = vodka?.pkg;
    return {
      ...g, source: 'custom', origin: vodka ? 'VODKA' : 'Manual', kind: g.kind || 'game',
      launch: g.url ? { type: 'url', url: g.url } : { type: 'exe', exe: g.exe, args: g.args || [], cwd: g.cwd || path.dirname(g.exe) },
      folder: vodka?.gameDir || (g.exe ? path.dirname(g.exe) : null),
      runtimeFolder: vodka ? path.dirname(g.exe) : null,
      iconExe: g.exe || null, exeKey: g.exe ? norm(g.exe) : null, storeKey: g.storeKey || null,
      cover: g.cover ? fileUrl(g.cover) : pkg?.cover || null,
      hero: g.hero ? fileUrl(g.hero) : g.cover ? fileUrl(g.cover) : pkg?.hero || null,
      customArt: !!g.cover,
      missing: g.exe ? !exists(g.exe) : false,
    };
  });

  const sources = {
    steam: scanSteam(root), steamShortcuts: scanSteamShortcuts(root), epic: scanEpic(), gog: scanGog(),
    xbox: scanXbox(pending), ubisoft: scanUbisoft(), riot: scanRiot(), folder: scanFolders(config.folders, pending, ignored), apps: scanApps(root),
  };
  scanEa(pending);

  const games = [...manual];
  const duplicates = [];
  const byId = new Map(games.map((g) => [g.id, g]));
  const byExe = new Map(games.filter((g) => g.exeKey).map((g) => [g.exeKey, g]));
  const byStore = new Map(games.filter((g) => g.storeKey).map((g) => [g.storeKey, g]));
  const addGame = (g) => {
    const dup = byId.get(g.id) || (g.exeKey && byExe.get(g.exeKey)) || (g.storeKey && byStore.get(g.storeKey));
    if (dup) {
      duplicates.push({ kept: dup.title, keptOrigin: dup.origin, dropped: g.title, droppedOrigin: g.origin });
      if (!dup.cover && g.cover) { dup.cover = g.cover; dup.hero = dup.hero || g.hero; dup.logo = dup.logo || g.logo; }
      return;
    }
    games.push(g); byId.set(g.id, g);
    if (g.exeKey) byExe.set(g.exeKey, g);
    if (g.storeKey) byStore.set(g.storeKey, g);
  };
  for (const list of Object.values(sources)) list.forEach(addGame);

  // 2) Atalhos: confirmam jogos já encontrados ou viram jogos/pendências.
  const shortcuts = scanShortcuts();
  let shortcutGames = 0;
  for (const s of shortcuts) {
    if (s.storeKey) {
      if (byStore.has(s.storeKey)) continue; // jogo já detectado pela loja
      const id = `shortcut:${s.storeKey}`;
      if (!ignored.has(id) && !pending.some((p) => p.id === id)) pending.push({ id, title: s.title, reason: `Atalho de ${s.storeKey.startsWith('epic') ? 'Epic Games' : 'Steam'} encontrado, mas o jogo não está instalado`, type: 'url', url: s.url, storeKey: s.storeKey });
      continue;
    }
    const k = norm(s.exe);
    if (byExe.has(k) || ignored.has(`shortcut:${k}`)) continue;
    if (!exists(s.exe)) continue;
    addGame({ id: `shortcut:${k}`, title: s.title, source: 'shortcut', origin: 'Atalho', kind: 'game',
      launch: { type: 'exe', exe: s.exe, args: s.args ? s.args.match(/"[^"]*"|\S+/g)?.map((a) => a.replace(/^"|"$/g, '')) || [] : [], cwd: s.cwd || path.dirname(s.exe) },
      folder: path.dirname(s.exe), iconExe: s.exe, exeKey: k });
    shortcutGames++;
  }

  const visible = games.filter((g) => !ignored.has(g.id));
  const count = (src, kind = 'game') => visible.filter((g) => g.source === src && g.kind === kind).length;
  const report = {
    scannedAt: Date.now(),
    origins: [
      { key: 'steam', label: 'Steam', games: count('steam'), apps: count('steam', 'app') },
      { key: 'epic', label: 'Epic Games', games: count('epic') },
      { key: 'gog', label: 'GOG', games: count('gog') },
      { key: 'xbox', label: 'Xbox', games: count('xbox') },
      { key: 'ubisoft', label: 'Ubisoft', games: count('ubisoft') },
      { key: 'riot', label: 'Riot', games: count('riot') },
      { key: 'custom', label: 'Manual / VODKA', games: count('custom') },
      { key: 'folder', label: 'Pastas', games: count('folder') },
      { key: 'shortcut', label: 'Atalhos', games: count('shortcut') },
      { key: 'app', label: 'Apps', games: 0, apps: count('app', 'app') },
    ],
    totalGames: visible.filter((g) => g.kind === 'game').length,
    totalApps: visible.filter((g) => g.kind === 'app').length,
    pending: pending.filter((p) => !ignored.has(p.id)),
    duplicates,
    shortcutsChecked: shortcuts.length,
  };
  return { games: visible.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')), report };
}

module.exports = { scanAll };
