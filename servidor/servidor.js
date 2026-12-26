// Servidor de la isla: sirve web/ y lleva las salas y las partidas por WebSocket.
//   npm start            (PORT=3006, HOST=127.0.0.1)
//
// El navegador solo manda intenciones («tiro», «voy ahí», «juego esta carta»). Los dados, el mazo y las
// reglas están aquí (motor.js) y a cada jugador se le cuenta solo lo que puede saber: las cartas de los
// demás no salen nunca del servidor.

import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants as Z, gzip } from 'node:zlib';
import { WebSocket, WebSocketServer } from 'ws';
import { crearMotor } from './motor.js';

const env = process.env;
const PORT = Number(env.PORT ?? 3006);
const HOST = env.HOST ?? '127.0.0.1';
const WEB = fileURLToPath(new URL('../web/', import.meta.url));
const FICHERO = resolve(fileURLToPath(new URL('../data/', import.meta.url)), env.ISLA_SALAS ?? 'salas.json');
const DOMINIO = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(env.DOMINIO ?? '') ? env.DOMINIO : ''; // con él, la web se anuncia a los buscadores
const VEL = Number(env.ISLA_VELOCIDAD ?? 1); // solo para las pruebas: la partida, más deprisa

const MS = {
  turno: Number(env.ISLA_MS_TURNO ?? 60_000),
  respuesta: Number(env.ISLA_MS_RESPUESTA ?? 20_000), // anular una carta, repetir la tirada
  ausente: Number(env.ISLA_MS_AUSENTE ?? 40_000),     // sin conexión, hasta que juega el ordenador
  vacia: 30 * 60_000,
};
const PLAZAS = 4, FALLOS = 3, NOMBRE_MAX = 14;
const MAX_SALAS = 200, SALAS_POR_IP_Y_HORA = 40;
const RAFAGA = 30, POR_SEGUNDO = 10;

const salas = new Map();
const enVivo = (p) => p.socket?.readyState === WebSocket.OPEN;
const personas = (s) => s.plazas.filter((p) => !p.bot);
const conectadas = (s) => personas(s).filter(enVivo);
const enviar = (ws, m) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));

// --- Salas --------------------------------------------------------------------------

function codigoNuevo() {
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do c = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(''); while (salas.has(c));
  return c;
}
const nuevaPlaza = (nombre, token, socket, bot = false) => ({ nombre, token, socket, bot, fallos: 0, fuera: false, otra: false, visto: null, reloj: null });
const anfitrion = (s) => s.plazas.findIndex((p) => !p.bot);
/** ¿Juega el ordenador en este asiento? */
const cpuDe = (s) => Array.from({ length: PLAZAS }, (_, i) => { const p = s.plazas[i]; return !p || p.bot || p.fuera; });
const nombresDe = (s) => Array.from({ length: PLAZAS }, (_, i) => s.plazas[i]?.nombre ?? '');

function encender(s) {
  s.motor?.parar();
  s.motor = crearMotor({
    velocidad: VEL,
    guardado: s.guardado,
    emite: (q, a, solo, suyo) => {
      soltarFoto(s); // primero lo que ya había cambiado; después, el aviso
      s.plazas.forEach((p, i) => enviar(p.socket, { t: 'ev', q, a: i === solo ? suyo : a }));
    },
    cambia: () => { s.pendiente ??= setImmediate(() => soltarFoto(s)); },
  });
}

/** Manda a cada uno lo que ve de la partida. */
function soltarFoto(s, solo = null) {
  if (!solo) { clearImmediate(s.pendiente); if (!s.pendiente) return; s.pendiente = null; }
  if (!s.motor) return;
  vigilar(s);
  s.plazas.forEach((p, i) => { if (enVivo(p) && (!solo || p === solo)) enviar(p.socket, fotoDe(s, p, i)); });
  if (!solo) guardar();
}
function fotoDe(s, p, i) {
  const f = s.motor.foto(i, p.visto);
  p.visto = f.ver;
  return {
    ...f, t: 'juego', yo: i, n: s.ronda, nombres: nombresDe(s),
    voto: f.paso || (s.motor.acabada && p.otra),
    plazo: s.hasta ? Math.max(1, s.hasta - Date.now()) : 0,
    fuera: s.plazas.flatMap((q, j) => (!q.bot && !enVivo(q) ? [j] : [])),
  };
}

/** Pone el plazo de quien tiene que decidir. Con una sola persona en la sala no hay prisa. */
function vigilar(s) {
  const m = s.motor.momento, solo = conectadas(s).length < 2;
  if (m === s.momento && solo === s.solo) return;
  Object.assign(s, { momento: m, solo });
  clearTimeout(s.reloj);
  s.reloj = s.hasta = null;
  const quienes = s.motor.decide();
  if (!quienes.length || solo) return;
  const fase = m.split('|')[1], ms = fase === 'react' || fase === 'repe' ? MS.respuesta : MS.turno;
  s.hasta = Date.now() + ms;
  s.reloj = setTimeout(() => {
    s.hasta = null;
    for (const j of s.motor.decide()) {
      const p = s.plazas[j];
      if (fase !== 'react' && fase !== 'repe' && ++p.fallos >= FALLOS) { p.fuera = true; s.motor.asiento(j, true); } else s.motor.empuja(j);
    }
  }, ms);
}

function empezar(s) {
  s.fase = 'juego';
  s.ronda = `${s.codigo}${Date.now().toString(36)}`;
  for (const p of s.plazas) Object.assign(p, { otra: false, fallos: 0, visto: null });
  if (!s.motor) encender(s);
  s.motor.nueva(s.plazas.length, cpuDe(s), nombresDe(s));
  s.motor.pausa(!conectadas(s).length);
  s.plazas.forEach((p) => { if (!p.bot && !enVivo(p)) faltar(s, p); });
}

const vistaSala = (s, i) => ({
  t: 'sala', codigo: s.codigo, publica: s.publica, fase: s.fase, yo: i, manda: i === anfitrion(s),
  plazas: s.plazas.map((p) => ({ nombre: p.nombre, bot: p.bot, conectado: p.bot || enVivo(p) })),
});
function repartir(s) {
  if (s.fase === 'juego') { s.pendiente ??= setImmediate(() => soltarFoto(s)); return; }
  s.plazas.forEach((p, i) => enviar(p.socket, vistaSala(s, i)));
  guardar();
}
function borrar(s) {
  clearTimeout(s.reloj);
  clearImmediate(s.pendiente);
  for (const p of s.plazas) clearTimeout(p.reloj);
  s.motor?.parar();
  s.motor = null;
  salas.delete(s.codigo);
  guardar();
}

/** Alguien se va a propósito: antes de empezar deja el sitio libre; en plena partida, sigue el ordenador. */
function salir(s, p) {
  clearTimeout(p.reloj);
  if (s.fase === 'espera') s.plazas.splice(s.plazas.indexOf(p), 1);
  else { Object.assign(p, { socket: null, token: null, bot: true }); s.motor.asiento(s.plazas.indexOf(p), true); revancha(s); }
  if (!personas(s).length) return borrar(s);
  mirarVacia(s);
  repartir(s);
}
function mirarVacia(s) {
  const nadie = !conectadas(s).length;
  s.vacia = nadie ? s.vacia ?? Date.now() : null;
  if (s.fase === 'juego') s.motor.pausa(nadie); // sin nadie mirando, el ordenador espera
}
/** Se ha cortado la conexión: su sitio le espera, y al rato juega el ordenador por él. */
function faltar(s, p) {
  clearTimeout(p.reloj);
  p.reloj = setTimeout(() => {
    if (enVivo(p) || !salas.has(s.codigo)) return;
    if (s.fase === 'espera') { if (conectadas(s).length) salir(s, p); return; }
    p.fuera = true;
    s.motor.asiento(s.plazas.indexOf(p), true);
  }, MS.ausente);
}
function volver(s, p) {
  clearTimeout(p.reloj);
  p.fallos = 0;
  if (p.fuera) { p.fuera = false; if (s.fase === 'juego') s.motor.asiento(s.plazas.indexOf(p), false); }
}
function revancha(s) {
  if (s.fase === 'juego' && s.motor.acabada && conectadas(s).length && conectadas(s).every((p) => p.otra)) empezar(s);
}

// --- Guardado: un reinicio del servidor no corta las partidas --------------------------

let porGuardar = null;
function guardarYa() {
  clearTimeout(porGuardar);
  porGuardar = null;
  const datos = [...salas.values()].map((s) => ({
    codigo: s.codigo, publica: s.publica, fase: s.fase, ronda: s.ronda, guardado: s.guardado,
    plazas: s.plazas.map(({ nombre, token, bot }) => ({ nombre, token, bot })),
  }));
  try {
    mkdirSync(dirname(FICHERO), { recursive: true });
    // Solo lo lee este usuario: lleva las llaves con las que cada jugador recupera su sitio
    writeFileSync(`${FICHERO}.tmp`, JSON.stringify(datos), { mode: 0o600 });
    renameSync(`${FICHERO}.tmp`, FICHERO);
  } catch (e) { console.error('No se pudieron guardar las salas:', e); }
}
function guardar() { porGuardar ??= setTimeout(guardarYa, 1000); }

function cargar() {
  if (!existsSync(FICHERO)) return;
  let datos = [];
  try { datos = JSON.parse(readFileSync(FICHERO, 'utf8')); } catch (e) { return console.error('No se pudieron leer las salas guardadas:', e); }
  for (const d of datos) {
    try {
      if (d.fase === 'juego' && !d.guardado?.texto) continue; // ya había acabado
      const s = { ...d, vacia: Date.now(), motor: null, reloj: null, hasta: null, plazas: d.plazas.map((p) => ({ ...nuevaPlaza(p.nombre, p.token, null, p.bot) })) };
      if (s.fase === 'juego') {
        encender(s);
        if (!s.motor.carga(cpuDe(s), nombresDe(s))) { s.motor.parar(); continue; }
        s.motor.pausa(true);
      }
      salas.set(s.codigo, s);
    } catch (e) { console.error('Sala que no se ha podido recuperar:', d?.codigo, e); }
  }
}

// --- Mensajes ------------------------------------------------------------------------

// Los nombres acaban dentro del HTML de los demás: aquí se quita todo lo que pueda ser una etiqueta
const limpiar = (v) => (typeof v === 'string' ? v.normalize('NFKC').replace(/[<>&"'`{}|~\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NOMBRE_MAX).trim() : '');
const tokenOk = (v) => typeof v === 'string' && /^[\w-]{16,64}$/.test(v);
const creadas = new Map(); // ip → momentos de creación en la última hora

function sentar(ctx, ws, s, nombre, token) {
  if (nombre && s.plazas.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) nombre = `${nombre.slice(0, NOMBRE_MAX - 2)} ${s.plazas.length + 1}`;
  const p = nuevaPlaza(nombre, token, ws);
  s.plazas.push(p);
  Object.assign(ctx, { sala: s, plaza: p });
  mirarVacia(s);
  repartir(s);
}

const DE_PARTIDA = ['tirar', 'cueva', 'ir', 'bola', 'resp', 'carta', 'nouso'];

function recibir(ctx, ws, m) {
  const mal = (error) => enviar(ws, { t: 'error', error });
  const { sala: s, plaza: p } = ctx;
  if (DE_PARTIDA.includes(m.t)) {
    if (!p || s.fase !== 'juego') return mal('ahorano');
    volver(s, p);
    return s.motor.orden(s.plazas.indexOf(p), m);
  }
  switch (m.t) {
    case 'crear': case 'rapida': {
      if (!tokenOk(m.token)) return mal('mal');
      if (p) { salir(s, p); ctx.sala = ctx.plaza = null; }
      if (m.t === 'rapida') {
        const hueco = [...salas.values()].filter((x) => x.publica && x.fase === 'espera' && x.plazas.length < PLAZAS && conectadas(x).length && !x.plazas.some((q) => q.token === m.token)).sort((a, b) => b.plazas.length - a.plazas.length)[0];
        if (hueco) return sentar(ctx, ws, hueco, limpiar(m.nombre), m.token);
      }
      if (salas.size >= MAX_SALAS) return mal('lleno');
      const ahora = Date.now(), hechas = (creadas.get(ctx.ip) ?? []).filter((t) => ahora - t < 3600_000);
      if (hechas.length >= SALAS_POR_IP_Y_HORA) return mal('muchas');
      creadas.set(ctx.ip, [...hechas, ahora]);
      const sala = { codigo: codigoNuevo(), publica: m.t === 'rapida' || m.publica === true, fase: 'espera', plazas: [], guardado: { texto: null }, motor: null, ronda: '', vacia: null, reloj: null, hasta: null };
      salas.set(sala.codigo, sala);
      return sentar(ctx, ws, sala, limpiar(m.nombre), m.token);
    }
    case 'entrar': {
      const sala = salas.get(String(m.sala ?? '').toUpperCase());
      if (!sala || !tokenOk(m.token)) return mal('noexiste');
      if (p && s !== sala) { salir(s, p); ctx.sala = ctx.plaza = null; }
      const q = sala.plazas.find((x) => x.token === m.token);
      if (q) {
        // Vuelve quien ya estaba (recarga, corte, o de la portada a la isla). La otra pestaña se entera y no insiste.
        if (q.socket && q.socket !== ws) { const vieja = q.socket; q.socket = null; enviar(vieja, { t: 'sustituido' }); vieja.close(); }
        Object.assign(q, { socket: ws, visto: null });
        Object.assign(ctx, { sala, plaza: q });
        volver(sala, q);
        mirarVacia(sala);
        if (sala.fase === 'juego') {
          if (!m.juego) return enviar(ws, { t: 'empieza', codigo: sala.codigo });
          soltarFoto(sala, q);
        }
        return repartir(sala);
      }
      if (m.volver) return mal('noexiste'); // quería recuperar un sitio que ya no es suyo
      if (sala.fase !== 'espera') return mal('empezada');
      if (sala.plazas.length >= PLAZAS) return mal('llena');
      return sentar(ctx, ws, sala, limpiar(m.nombre), m.token);
    }
    case 'bot': {
      if (!p || s.fase !== 'espera' || s.plazas.indexOf(p) !== anfitrion(s)) return mal('ahorano');
      if (m.poner) { if (s.plazas.length < PLAZAS) s.plazas.push(nuevaPlaza('', null, null, true)); } else { const i = s.plazas.findLastIndex((x) => x.bot); if (i >= 0) s.plazas.splice(i, 1); }
      return repartir(s);
    }
    case 'empezar': {
      if (!p || s.fase !== 'espera' || s.plazas.indexOf(p) !== anfitrion(s) || s.plazas.length < 2) return mal('ahorano');
      empezar(s);
      for (const q of s.plazas) enviar(q.socket, { t: 'empieza', codigo: s.codigo });
      return;
    }
    case 'revancha': {
      if (!p || s.fase !== 'juego' || !s.motor.acabada) return mal('ahorano');
      p.otra = true;
      revancha(s);
      return repartir(s);
    }
    case 'salir': {
      if (p) salir(s, p);
      ctx.sala = ctx.plaza = null;
      return enviar(ws, { t: 'fuera' });
    }
    default: return mal('mal');
  }
}

// --- HTTP ----------------------------------------------------------------------------

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };
const CABECERAS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
/** Lo que leen los buscadores y las tarjetas al compartir. Sin dominio (en casa), se pide que no se indexe. */
function presentar(html) {
  if (!DOMINIO) return html.replace('<!--dominio-->', '<meta name="robots" content="noindex">');
  const u = `https://${DOMINIO}/`, frase = 'Roba la joya del volcán y llega al muelle antes que nadie. Gratis en el navegador, online o contra el ordenador.';
  return html.replace('<!--dominio-->', `<link rel="canonical" href="${u}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bola de Fuego">
<meta property="og:title" content="Bola de Fuego · juego de mesa online y gratis">
<meta property="og:description" content="${frase}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${u}compartir.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="es_ES">
<meta name="twitter:card" content="summary_large_image">`);
}
const comprimir = { br: (b) => promisify(brotliCompress)(b, { params: { [Z.BROTLI_PARAM_QUALITY]: 9 } }), gzip: promisify(gzip) };
const ligeros = new Map(); // fichero + forma + fecha → Promise<Buffer>

const http = createServer(async (req, res) => {
  for (const [k, v] of Object.entries(CABECERAS)) res.setHeader(k, v);
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  let ruta;
  try { ruta = decodeURIComponent((req.url ?? '/').split('?')[0]); } catch { return res.writeHead(400).end(); }
  if (ruta === '/api/ahora') {
    const v = [...salas.values()];
    return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({
      salas: v.filter((s) => s.publica && s.fase === 'espera' && s.plazas.length < PLAZAS && conectadas(s).length).slice(0, 6).map((s) => ({ codigo: s.codigo, nombre: s.plazas[anfitrion(s)].nombre, n: s.plazas.length })),
      partidas: v.filter((s) => s.fase === 'juego' && conectadas(s).length).length,
    }));
  }
  const noEsta = () => res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No está');
  if (ruta.includes('\0') || ruta.split('/').some((x) => x.startsWith('.'))) return noEsta();
  if (ruta === '/robots.txt') return res.writeHead(200, { 'Content-Type': TIPOS['.txt'] }).end(DOMINIO ? `User-agent: *\nAllow: /\n\nSitemap: https://${DOMINIO}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
  if (ruta === '/sitemap.xml' && DOMINIO) return res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' }).end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://${DOMINIO}/</loc></url></urlset>\n`);
  const fichero = join(WEB, ruta === '/' ? 'index.html' : normalize(ruta));
  if (!fichero.startsWith(WEB.endsWith(sep) ? WEB : WEB + sep) || !existsSync(fichero) || !statSync(fichero).isFile()) return noEsta();
  const ext = extname(fichero);
  // Lo de datos/ lleva su huella en el nombre: si cambia, se llama de otra forma
  const cab = { 'Content-Type': TIPOS[ext] ?? 'application/octet-stream', 'Cache-Control': ruta.startsWith('/datos/') ? 'public, max-age=31536000, immutable' : 'no-cache', Vary: 'Accept-Encoding' };
  try {
    const mtime = statSync(fichero).mtimeMs, acepta = String(req.headers['accept-encoding'] ?? '');
    const forma = !['.html', '.js', '.css', '.svg', '.bin', '.txt'].includes(ext) ? null : /\bbr\b/.test(acepta) ? 'br' : /\bgzip\b/.test(acepta) ? 'gzip' : null;
    cab.ETag = `"${mtime.toString(36)}${forma ?? ''}${DOMINIO}"`;
    if (req.headers['if-none-match'] === cab.ETag) return res.writeHead(304, cab).end();
    let cuerpo;
    const leer = () => (fichero === join(WEB, 'index.html') ? Buffer.from(presentar(readFileSync(fichero, 'utf8'))) : readFileSync(fichero));
    if (forma) {
      const k = `${fichero}|${forma}|${mtime}`;
      if (!ligeros.has(k)) ligeros.set(k, comprimir[forma](leer()));
      cuerpo = await ligeros.get(k);
      cab['Content-Encoding'] = forma;
    } else cuerpo = leer();
    cab['Content-Length'] = cuerpo.length;
    res.writeHead(200, cab).end(req.method === 'HEAD' ? undefined : cuerpo);
  } catch (e) { console.error(ruta, e); if (!res.headersSent) res.writeHead(500); res.end(); }
});

/** Por el túnel de Cloudflare todas las conexiones llegan desde este equipo: la IP va en la cabecera. */
function ipDe(req) {
  const directa = (req.socket.remoteAddress ?? '?').replace(/^::ffff:/, ''), cf = req.headers['cf-connecting-ip'];
  return ['127.0.0.1', '::1'].includes(directa) && typeof cf === 'string' && cf.length < 64 ? cf : directa;
}
/** Solo desde la propia web: una página ajena no puede jugar en nombre de quien la visita. */
function origenOk({ req }) {
  const { origin, host } = req.headers;
  if (!origin) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 2048, verifyClient: origenOk });
wss.on('connection', (ws, req) => {
  const ctx = { sala: null, plaza: null, ip: ipDe(req) };
  let fichas = RAFAGA, antes = Date.now();
  ws.vivo = true;
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('error', () => ws.terminate());
  ws.on('message', (datos) => {
    const ahora = Date.now();
    fichas = Math.min(RAFAGA, fichas + ((ahora - antes) / 1000) * POR_SEGUNDO);
    antes = ahora;
    if (--fichas < 0) return ws.close(1008, 'ritmo');
    let m;
    try { m = JSON.parse(String(datos)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (ctx.plaza && ctx.plaza.socket !== ws) ctx.sala = ctx.plaza = null; // su sitio lo tiene ya otra pestaña
    try { recibir(ctx, ws, m); } catch (e) { console.error('Mensaje que ha fallado:', m.t, e); enviar(ws, { t: 'error', error: 'servidor' }); }
  });
  ws.on('close', () => {
    const { sala: s, plaza: p } = ctx;
    if (!p || p.socket !== ws || !salas.has(s.codigo)) return;
    p.socket = null;
    faltar(s, p);
    mirarVacia(s);
    revancha(s);
    repartir(s);
  });
});

// Un móvil que pierde la cobertura no avisa: si no contesta, se da por desconectado
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.vivo) { ws.terminate(); continue; }
    ws.vivo = false;
    ws.ping();
  }
}, 15_000).unref();
setInterval(() => {
  const ahora = Date.now();
  for (const s of salas.values()) if (s.vacia && ahora - s.vacia > MS.vacia) borrar(s);
  for (const [ip, v] of creadas) if (v.every((t) => ahora - t > 3600_000)) creadas.delete(ip);
}, 60_000).unref();

// Un fallo en una partida no puede tirar las demás
process.on('unhandledRejection', (e) => console.error('Fallo en una partida:', e));
for (const aviso of ['SIGINT', 'SIGTERM']) process.on(aviso, () => { guardarYa(); process.exit(0); });

cargar();
http.listen(PORT, HOST, () => console.log(`Bola de Fuego: http://localhost:${http.address().port}`));
