// Benevol — música de tema por jogo (estilo menu do PS5).
// Fonte automática: a trilha de áudio do trailer oficial da página do jogo na Steam (só o áudio, ~1-3 MB).
// O usuário também pode escolher um arquivo de música próprio para qualquer jogo.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { steamAppIdFor } = require('./art');

const UA = { 'User-Agent': 'Benevol/1.0' };
const MAX_SECONDS = 150; // tema não precisa do trailer inteiro

async function get(url, timeout = 15000) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

const secondsOf = (iso) => {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/.exec(iso || '');
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
};

// Lê o manifesto DASH do trailer e devolve as URLs da faixa de áudio (init + pedaços).
function audioSegments(mpd, mpdUrl) {
  const audioSet = /<AdaptationSet[^>]*contentType="audio"[\s\S]*?<\/AdaptationSet>/.exec(mpd)?.[0];
  if (!audioSet) return null;
  const rep = /<Representation[^>]*id="([^"]+)"/.exec(audioSet)?.[1];
  const tpl = /<SegmentTemplate([^>]*)>/.exec(audioSet)?.[1] || '';
  const attr = (n) => new RegExp(`${n}="([^"]*)"`).exec(tpl)?.[1];
  const init = attr('initialization'), media = attr('media');
  const timescale = +attr('timescale') || 1, duration = +attr('duration') || 0, start = +(attr('startNumber') || 1);
  if (!rep || !init || !media || !duration) return null;
  const total = Math.min(secondsOf(/mediaPresentationDuration="([^"]+)"/.exec(mpd)?.[1]) || 60, MAX_SECONDS);
  const count = Math.max(1, Math.ceil(total / (duration / timescale)));
  const base = mpdUrl.replace(/[?#].*$/, '').replace(/[^/]+$/, '');
  const fill = (s, n) => s.replace(/\$RepresentationID\$/g, rep).replace(/\$Number%0(\d+)d\$/g, (_, w) => String(n).padStart(+w, '0')).replace(/\$Number\$/g, String(n));
  return { init: base + fill(init, 0), parts: Array.from({ length: count }, (_, i) => base + fill(media, start + i)) };
}

async function fromSteamTrailer(appid) {
  const data = await (await get(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=movies`)).json();
  const movies = data?.[appid]?.data?.movies || [];
  // Prefere o trailer principal (lançamento/oficial); evita vídeos de classificação etária e bastidores.
  const score = (m) => (/launch|official|trailer/i.test(m.name) ? 2 : 0) - (/esrb|pegi|rated|dev ?diary|interview|behind/i.test(m.name) ? 3 : 0) + (m.highlight ? 1 : 0);
  const pick = [...movies].sort((a, b) => score(b) - score(a))[0];
  const mpdUrl = pick?.dash_h264 || pick?.dash_av1;
  if (!mpdUrl) return null;
  const segs = audioSegments(await (await get(mpdUrl)).text(), mpdUrl);
  if (!segs) return null;
  return { source: 'Steam', ref: appid, name: pick.name, segs };
}

async function downloadSegments(segs, file) {
  const bufs = [Buffer.from(await (await get(segs.init)).arrayBuffer())];
  for (const u of segs.parts) {
    try { bufs.push(Buffer.from(await (await get(u)).arrayBuffer())); } catch { break; } // fim real do trailer
  }
  if (bufs.length < 3) return null;
  fs.writeFileSync(file, Buffer.concat(bufs)); // init + pedaços = um .m4a (MP4 fragmentado) que o Chromium toca
  return file;
}

async function findMusic(game, { musicDir }) {
  const appid = /^steam:(\d+)$/.exec(game.id)?.[1] || await steamAppIdFor(game).catch(() => null);
  if (!appid) return null;
  const found = await fromSteamTrailer(appid).catch(() => null);
  if (!found) return null;
  const dir = path.join(musicDir, crypto.createHash('sha1').update(game.id).digest('hex').slice(0, 16));
  fs.mkdirSync(dir, { recursive: true });
  const file = await downloadSegments(found.segs, path.join(dir, 'theme.m4a')).catch(() => null);
  if (!file) return null;
  return { source: found.source, ref: found.ref, name: found.name, file, at: Date.now() };
}

module.exports = { findMusic };
