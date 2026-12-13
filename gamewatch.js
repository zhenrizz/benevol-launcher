// Benevol — vigia do modo jogo.
// Roda com o próprio executável em modo Node (ELECTRON_RUN_AS_NODE=1), sem janela, enquanto o Benevol está fechado.
// Espera o jogo fechar (processo iniciado + todos os .exe da pasta do jogo) e reabre o Benevol com --resume.
const fs = require('fs');
const { execFile, spawn } = require('child_process');

const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const names = new Set((job.names || []).map((n) => n.toLowerCase()));
const pid = job.pid ? String(job.pid) : null;
const INTERVAL = 5000;
const MAX_WAIT_START = 6 * 60e3; // o jogo nunca apareceu (ex.: aviso de administrador recusado)

let seen = !!pid;
let misses = 0;
const started = Date.now();

function running(cb) {
  // windowsHide sem detached: o tasklist ganha um console oculto (sem console ele não devolve nada).
  execFile('tasklist', ['/nh', '/fo', 'csv'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
    if (err) return cb(null);
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/^"([^"]+)","(\d+)"/);
      if (!m) continue;
      if ((pid && m[2] === pid) || names.has(m[1].toLowerCase())) return cb(true);
    }
    cb(false);
  });
}

function relaunch() {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(job.relaunch.exe, job.relaunch.args, { detached: true, stdio: 'ignore', env }).unref();
  setTimeout(() => process.exit(0), 500);
}

function tick() {
  running((on) => {
    if (on === null) return setTimeout(tick, INTERVAL); // falha momentânea do tasklist: tenta de novo
    if (on) { seen = true; misses = 0; return setTimeout(tick, INTERVAL); }
    if (!seen) {
      if (Date.now() - started > MAX_WAIT_START) return relaunch();
      return setTimeout(tick, INTERVAL);
    }
    // Duas checagens seguidas sem o jogo: cobre o intervalo entre o "lançador" fechar e o jogo real abrir.
    if (++misses >= 2) return relaunch();
    setTimeout(tick, INTERVAL);
  });
}

setTimeout(tick, INTERVAL);
