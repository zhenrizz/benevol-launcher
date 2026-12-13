// Benevol — busca automática de banners (capa vertical, fundo panorâmico e logo).
// Fontes, em ordem: loja Steam, página da Epic Games Store, Microsoft Store (todas sem chave) e SteamGridDB (chave opcional do usuário).
// Só o nome do jogo é enviado. As imagens são baixadas para %APPDATA%\Benevol\art e usadas offline depois.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UA = { 'User-Agent': 'Benevol/1.0' };
const STEAM_CDN = 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps';

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[™®©]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

async function get(url, opts = {}) {
  const res = await fetch(url, { headers: { ...UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 12000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}
async function json(url, opts) { return (await get(url, opts)).json(); }
async function exists(url) { try { const r = await fetch(url, { method: 'HEAD', headers: UA, signal: AbortSignal.timeout(8000) }); return r.ok; } catch { return false; } }

// ---------------------------------------------------------------- Steam (correspondência exata de nome)
async function steamMatch(title) {
  const data = await json(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&l=english&cc=US`);
  const want = norm(title);
  // Nome exato primeiro; senão aceita "contém" (ex.: Witcher 3 -> The Witcher 3: Wild Hunt), nunca um palpite solto.
  const items = data.items || [];
  return items.find((i) => norm(i.name) === want)
    || (want.length >= 5 && items.slice(0, 3).find((i) => norm(i.name).includes(want) && !/soundtrack|dlc|pack|demo/i.test(i.name))) || null;
}
async function fromSteam(title) {
  const hit = await steamMatch(title);
  if (!hit) return null;
  const base = `${STEAM_CDN}/${hit.id}`;
  const [cover2x, cover, hero, logo] = await Promise.all(['library_600x900_2x.jpg', 'library_600x900.jpg', 'library_hero.jpg', 'logo.png'].map((f) => exists(`${base}/${f}`)));
  return {
    source: 'Steam', ref: hit.id,
    cover: cover2x ? `${base}/library_600x900_2x.jpg` : cover ? `${base}/library_600x900.jpg` : null,
    hero: hero ? `${base}/library_hero.jpg` : `${base}/header.jpg`,
    logo: logo ? `${base}/logo.png` : null,
  };
}

// ---------------------------------------------------------------- Epic Games Store (página pública do produto)
function epicSlug(title) { return String(title).toLowerCase().replace(/&/g, 'and').replace(/['’:™®©]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
async function fromEpic(title, slugHint) {
  const slug = slugHint || epicSlug(title);
  const data = await json(`https://store-content-ipv4.ak.epicgames.com/api/en-US/content/products/${encodeURIComponent(slug)}`);
  const name = data.productName || data._title || '';
  if (norm(name) && norm(name) !== norm(title) && !norm(name).startsWith(norm(title))) return null;
  // A página principal do produto (productHome) tem a arte oficial; as outras são DLCs, modos e ofertas.
  const home = (data.pages || []).find((p) => p.type === 'productHome' || p._slug === 'home');
  const hero = home?.data?.hero || {};
  const cover = hero.portraitBackgroundImageUrl || home?.data?.about?.image?.src || null;
  const wide = hero.backgroundImageUrl || null;
  if (!cover && !wide) return null;
  return { source: 'Epic Games Store', ref: slug, cover, hero: wide, logo: null };
}

// ---------------------------------------------------------------- Microsoft Store (catálogo público)
// Cobre jogos fora da Steam/Epic que têm versão para Windows/Xbox (ex.: Roblox, Minecraft).
const MS_SUFFIX = /\s*(?:[-–:]\s*)?(?:\(?\s*(?:for\s+)?(?:windows(?:\s+(?:10|11|edition))?|xbox(?:\s+one|\s+series\s+x\|s)?|pc|not supported)\s*\)?)$/i;
const msBase = (t) => { let s = String(t || ''); for (let i = 0; i < 3; i++) s = s.replace(MS_SUFFIX, ''); return s; };
async function fromMicrosoftStore(title) {
  const want = norm(title);
  if (want.length < 3) return null;
  const q = `https://www.microsoft.com/msstoreapiprod/api/autosuggest?market=en-us&clientId=7F27B536-CF6B-4C65-8638-A0F8CBDFCA65&sources=DCatAll-Products&filter=+ClientType:StoreWeb&counts=8&query=${encodeURIComponent(title)}`;
  const data = await json(q);
  const hits = (data.ResultSets || []).flatMap((r) => r.Suggests || [])
    .map((x) => ({ title: x.Title, id: (x.Metas || []).find((m) => m.Key === 'BigCatalogId')?.Value }))
    .filter((x) => x.id && norm(msBase(x.title)) === want);
  if (!hits.length) return null;
  hits.sort((a, b) => (/windows|pc/i.test(b.title) ? 1 : 0) - (/windows|pc/i.test(a.title) ? 1 : 0));
  const ids = hits.slice(0, 3).map((h) => h.id).join(',');
  const prod = await json(`https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${ids}&market=US&languages=en-US`);
  const order = hits.map((h) => h.id);
  const products = (prod.Products || []).sort((a, b) => order.indexOf(a.ProductId) - order.indexOf(b.ProductId));
  const url = (i) => (i ? (i.Uri.startsWith('//') ? 'https:' + i.Uri : i.Uri) : null);
  for (const p of products) {
    const imgs = p.LocalizedProperties?.[0]?.Images || [];
    const by = (purpose) => imgs.filter((i) => i.ImagePurpose === purpose).sort((a, b) => b.Width * b.Height - a.Width * a.Height)[0];
    const wideHero = imgs.filter((i) => /Hero|Screenshot/.test(i.ImagePurpose) && i.Width >= 1280 && i.Width / i.Height > 1.5).sort((a, b) => b.Width - a.Width)[0];
    const cover = url(by('Poster') || by('BoxArt'));
    const hero = url(by('SuperHeroArt') || wideHero);
    if (cover || hero) return { source: 'Microsoft Store', ref: p.ProductId, cover, hero, logo: null };
  }
  return null;
}

// ---------------------------------------------------------------- SteamGridDB (opcional, chave do próprio usuário)
async function fromSteamGridDB(title, key) {
  if (!key) return null;
  const h = { headers: { Authorization: `Bearer ${key}` } };
  const s = await json(`https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(title)}`, h);
  const want = norm(title);
  const game = (s.data || []).find((g) => norm(g.name) === want) || null;
  if (!game) return null;
  const pick = async (kind, q) => { try { const r = await json(`https://www.steamgriddb.com/api/v2/${kind}/game/${game.id}${q}`, h); return r.data?.[0]?.url || null; } catch { return null; } };
  const [cover, hero, logo] = await Promise.all([pick('grids', '?dimensions=600x900'), pick('heroes', ''), pick('logos', '')]);
  if (!cover && !hero) return null;
  return { source: 'SteamGridDB', ref: game.id, cover, hero, logo };
}

// ---------------------------------------------------------------- download
async function download(url, dir, name) {
  if (!url) return null;
  try {
    const res = await get(url, { timeout: 20000 });
    const type = res.headers.get('content-type') || '';
    if (!type.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 2048) return null;
    const ext = type.includes('png') ? '.png' : type.includes('webp') ? '.webp' : '.jpg';
    const file = path.join(dir, name + ext);
    fs.writeFileSync(file, buf);
    return file;
  } catch { return null; }
}

// Busca arte para um jogo. Devolve { source, cover, hero, logo } com caminhos locais, ou null.
// Nomes tirados de atalhos/executáveis costumam vir com "Player", "Launcher", "x64"... ("Roblox Player" -> "Roblox").
function titleVariants(title) {
  const out = [String(title || '').trim()];
  let t = out[0];
  for (let i = 0; i < 3; i++) t = t.replace(/[\s_-]*(?:\((?:x64|x86|64-bit|32-bit)\)|player|launcher|client|beta|x64|x86|win64|win32|64-bit|pc|\.exe)$/i, '').trim();
  if (t && norm(t) !== norm(out[0]) && norm(t).length >= 3) out.push(t);
  return out;
}

// Nomes de pasta costumam ter o nome completo do jogo ("DRAGON BALL FighterZ") quando o .exe é abreviado ("DBFighterZ").
const GENERIC_DIR = /^(bin|binaries|win64|win32|x64|x86|game|games|jogos|program files( \(x86\))?|steamapps|common|documents|documentos|desktop|downloads|users|[a-z]:)$/i;
// Sobras comuns em nomes de pasta: versão, build, "portable" e sufixos de site (ex.: "-Exemplo.com").
const RELEASE_TAG = /\b(repack|portable|multi\d*|v?\d+(\.\d+){1,3}|build \d+|update \d+)\b/gi;
function cleanDirName(d) {
  return String(d || '').replace(/[^\s._-]+\.(com|net|org)\b/gi, ' ').replace(RELEASE_TAG, ' ').replace(/[._-]+/g, ' ').replace(/[\[\(][^\]\)]*[\]\)]/g, ' ').replace(/\s+/g, ' ').trim();
}
function folderVariants(game) {
  const exe = game.launch?.exe || game.exe;
  if (!exe || /\.(lnk|url)$/i.test(exe)) return [];
  const out = [];
  let dir = path.dirname(exe);
  for (let i = 0; i < 3; i++) {
    const name = path.basename(dir);
    if (!name || name === dir) break;
    if (!GENERIC_DIR.test(name)) { const c = cleanDirName(name); if (norm(c).length >= 3) out.push(c); }
    dir = path.dirname(dir);
  }
  return out;
}

async function findArt(game, { artDir, sgdbKey } = {}) {
  const names = [];
  for (const n of [...titleVariants(game.title), ...folderVariants(game)]) if (!names.some((m) => norm(m) === norm(n))) names.push(n);
  const tries = [];
  for (const n of names) tries.push(() => fromSteam(n));
  for (const n of names) tries.push(() => fromEpic(n, n === names[0] ? game.epicSlug : null));
  for (const n of names) tries.push(() => fromMicrosoftStore(n));
  for (const n of names) tries.push(() => fromSteamGridDB(n, sgdbKey));
  let found = null;
  for (const t of tries) {
    try { found = await t(); } catch { found = null; }
    if (found && (found.cover || found.hero)) break;
    found = null;
  }
  if (!found) return null;
  const dir = path.join(artDir, crypto.createHash('sha1').update(game.id).digest('hex').slice(0, 16));
  fs.mkdirSync(dir, { recursive: true });
  const [cover, hero, logo] = await Promise.all([download(found.cover, dir, 'cover'), download(found.hero, dir, 'hero'), download(found.logo, dir, 'logo')]);
  if (!cover && !hero) return null;
  return { source: found.source, ref: found.ref, cover, hero, logo, at: Date.now() };
}

// Id da Steam de um jogo que não veio da Steam (usado para achar o trailer/música).
async function steamAppIdFor(game) {
  const seen = new Set();
  for (const n of [...titleVariants(game.title), ...folderVariants(game)]) {
    if (seen.has(norm(n))) continue; seen.add(norm(n));
    const hit = await steamMatch(n).catch(() => null);
    if (hit) return String(hit.id);
  }
  return null;
}

module.exports = { findArt, norm, titleVariants, folderVariants, steamAppIdFor };
