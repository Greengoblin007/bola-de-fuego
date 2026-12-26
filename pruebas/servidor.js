// Salas de verdad contra un servidor aparte, por WebSocket.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';

const carpeta = mkdtempSync(join(tmpdir(), 'isla-')), PUERTO = Number(process.env.PUERTO ?? 3916), WEB = `http://127.0.0.1:${PUERTO}`;
let proceso;
async function arrancar(extra = {}) {
  proceso = spawn(process.execPath, [import.meta.dirname + '/../servidor/servidor.js'], { env: { ...process.env, PORT: PUERTO, ISLA_SALAS: join(carpeta, 'salas.json'), ISLA_VELOCIDAD: 150, ISLA_MS_TURNO: 150, ISLA_MS_RESPUESTA: 60, ISLA_MS_AUSENTE: 400, ...extra }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, mal) => { proceso.stdout.once('data', ok); proceso.once('exit', () => mal(new Error('el servidor no arranca'))); });
}
const parar = () => new Promise((ok) => { proceso.once('exit', ok); proceso.kill('SIGTERM'); });
before(() => arrancar());
after(async () => { await parar(); rmSync(carpeta, { recursive: true }); });

let serie = 0;
async function jugador(token = `llave-de-prueba-${++serie}`, opciones = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${PUERTO}/ws`, opciones), cola = [], espera = [];
  ws.on('message', (d) => { cola.push(JSON.parse(d)); for (const e of [...espera]) e(); });
  await new Promise((ok, mal) => { ws.once('open', ok); ws.once('error', mal); });
  return {
    ws, token, cola,
    manda: (m) => ws.send(JSON.stringify(m)),
    /** El primer mensaje pendiente que cumpla; los anteriores se descartan. */
    llega: (f, ms = 5000) => new Promise((ok, mal) => {
      const t = setTimeout(() => { espera.splice(espera.indexOf(mira), 1); mal(new Error('no llega ' + f)); }, ms);
      const mira = () => { const i = cola.findIndex(f); if (i < 0) return; const [m] = cola.splice(0, i + 1).slice(-1); clearTimeout(t); const k = espera.indexOf(mira); if (k >= 0) espera.splice(k, 1); ok(m); };
      espera.push(mira); mira();
    }),
  };
}
const sala = (n) => (m) => m.t === 'sala' && m.plazas.length === n;
async function mesa(extra = {}) {
  const a = await jugador(), b = await jugador();
  a.manda({ t: 'crear', nombre: 'Ana', token: a.token, ...extra });
  const { codigo } = await a.llega(sala(1));
  b.manda({ t: 'entrar', sala: codigo.toLowerCase(), nombre: 'ana', token: b.token });
  return { a, b, codigo, s: await b.llega(sala(2)) };
}
async function enJuego() {
  const x = await mesa();
  await x.a.llega(sala(2));
  x.a.manda({ t: 'empezar' });
  await x.a.llega((m) => m.t === 'empieza');
  await x.b.llega((m) => m.t === 'empieza');
  return x;
}

test('crear, entrar por código, nombres repetidos y peligrosos', async () => {
  const { a, b, s, codigo } = await mesa();
  assert.deepEqual(s.plazas.map((p) => p.nombre), ['Ana', 'ana 2']);
  assert.equal(s.manda, false);
  b.manda({ t: 'empezar' });
  assert.equal((await b.llega((m) => m.t === 'error')).error, 'ahorano');
  const c = await jugador();
  c.manda({ t: 'entrar', sala: codigo, nombre: '<img src=x onerror=1>', token: c.token });
  assert.doesNotMatch((await c.llega(sala(3))).plazas[2].nombre, /[<>&"']/);
  a.manda({ t: 'bot', poner: true });
  await a.llega(sala(4));
  const d = await jugador();
  d.manda({ t: 'entrar', sala: codigo, token: d.token });
  assert.equal((await d.llega((m) => m.t === 'error')).error, 'llena');
  a.manda({ t: 'salir' }); // manda el siguiente
  await b.llega((m) => m.t === 'sala' && m.plazas.length === 3 && m.manda && m.yo === 0);
  for (const x of [a, b, c, d]) x.ws.close();
});

test('jugar ya junta a dos desconocidos, y la sala sale en la portada', async () => {
  const a = await jugador(), b = await jugador();
  a.manda({ t: 'rapida', nombre: 'Uno', token: a.token });
  const { codigo } = await a.llega(sala(1));
  assert.deepEqual((await (await fetch(WEB + '/api/ahora')).json()).salas, [{ codigo, nombre: 'Uno', n: 1 }]);
  b.manda({ t: 'rapida', nombre: 'Dos', token: b.token });
  assert.equal((await b.llega(sala(2))).codigo, codigo);
  a.manda({ t: 'salir' }); b.manda({ t: 'salir' });
  await b.llega((m) => m.t === 'fuera');
  a.ws.close(); b.ws.close();
});

test('una partida entera, con las cartas ajenas ocultas, y otra después', async () => {
  const { a, b, codigo } = await enJuego();
  for (const x of [a, b]) x.manda({ t: 'entrar', volver: true, juego: true, sala: codigo, token: x.token });
  const fa = await a.llega((m) => m.t === 'juego'), fb = await b.llega((m) => m.t === 'juego');
  assert.deepEqual([fa.yo, fb.yo], [0, 1]);
  assert.deepEqual(fa.nombres.slice(0, 2), ['Ana', 'ana 2']);
  assert.ok(Array.isArray(fa.men[0].hand) && fa.men[1].hand === 1);
  assert.ok(fa.todo && fa.acta.length);
  // A los tres descuidos seguidos juega el ordenador: la partida acaba sola
  const fin = await a.llega((m) => m.t === 'juego' && m.phase === 'over', 50_000);
  assert.ok(fin.won >= 0);
  a.manda({ t: 'revancha' });
  await a.llega((m) => m.t === 'juego' && m.voto === true);
  b.manda({ t: 'revancha' });
  assert.notEqual((await a.llega((m) => m.t === 'juego' && m.phase !== 'over')).n, fa.n);
  a.ws.close(); b.ws.close();
});

test('volver tras un corte, en otra pestaña y tras un reinicio del servidor', async () => {
  const { a, b, codigo } = await enJuego();
  b.ws.close();
  a.manda({ t: 'entrar', volver: true, juego: true, sala: codigo, token: a.token });
  assert.deepEqual((await a.llega((m) => m.t === 'juego' && m.fuera.length === 1)).fuera, [1]);
  const b2 = await jugador(b.token);
  b2.manda({ t: 'entrar', volver: true, juego: true, sala: codigo, token: b.token });
  assert.equal((await b2.llega((m) => m.t === 'juego')).yo, 1);
  const b3 = await jugador(b.token);
  b3.manda({ t: 'entrar', volver: true, juego: true, sala: codigo, token: b.token });
  await b3.llega((m) => m.t === 'juego');
  await b2.llega((m) => m.t === 'sustituido');
  const intruso = await jugador();
  intruso.manda({ t: 'entrar', volver: true, juego: true, sala: codigo, token: intruso.token });
  assert.equal((await intruso.llega((m) => m.t === 'error')).error, 'noexiste');
  intruso.manda({ t: 'entrar', sala: codigo, token: intruso.token });
  assert.equal((await intruso.llega((m) => m.t === 'error')).error, 'empezada');
  await new Promise((r) => setTimeout(r, 300));
  await parar();
  await arrancar({ ISLA_VELOCIDAD: 1, ISLA_MS_TURNO: 60_000 });
  const a2 = await jugador(a.token);
  a2.manda({ t: 'entrar', volver: true, juego: true, sala: codigo, token: a.token });
  const f = await a2.llega((m) => m.t === 'juego');
  assert.equal(f.nombres[0], 'Ana');
  assert.ok(f.acta.length > 1);
  a2.ws.close();
});

test('la web: compresión, rutas prohibidas y otras páginas', async () => {
  const r = await fetch(WEB + '/juego.html');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  const pag = await r.text();
  for (const [, f, n] of pag.matchAll(/([\w-]+\.\w+\.bin):(\d+)/g)) {
    const d = await fetch(`${WEB}/datos/${f}`);
    assert.match(d.headers.get('cache-control'), /immutable/);
    assert.equal((await d.arrayBuffer()).byteLength, +n);
  }
  for (const u of ['/%2e%2e/servidor/servidor.js', '/..%2fpackage.json', '/data/salas.json', '/.git/config', '/%00']) assert.equal((await fetch(WEB + u)).status, 404, u);
  // Sin dominio no se anuncia; con él, la portada, robots y sitemap llevan la dirección
  assert.match(await (await fetch(WEB + '/')).text(), /noindex/);
  assert.match(await (await fetch(WEB + '/robots.txt')).text(), /Disallow: \//);
  assert.equal((await fetch(WEB + '/sitemap.xml')).status, 404);
  await parar();
  await arrancar({ DOMINIO: 'prueba.example' });
  const p = await (await fetch(WEB + '/')).text();
  assert.match(p, /canonical" href="https:\/\/prueba\.example\/"/);
  assert.doesNotMatch(p, /noindex|<!--dominio-->/);
  assert.match(await (await fetch(WEB + '/sitemap.xml')).text(), /https:\/\/prueba\.example\//);
  await assert.rejects(jugador('llave-de-otra-pagina', { origin: 'https://otra.example' }));
});
