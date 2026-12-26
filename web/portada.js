// La portada: elegir cómo jugar, la sala de espera y el pie. La partida está en juego.html.
import { IDIOMAS, elegir, idioma, t, traducir } from './textos.js';
import reglas from './reglas.js';

const $ = (s) => document.querySelector(s);
const leer = (caja, k) => { try { return JSON.parse(caja().getItem(k)); } catch { return null; } };
const anotar = (caja, k, v) => { try { v === null ? caja().removeItem(k) : caja().setItem(k, JSON.stringify(v)); } catch {} };
const pestana = () => sessionStorage, casa = () => localStorage;
const COLORES = ['#f5c211', '#dd2f33', '#2566d8', '#f573b6'];
const crea = (etiqueta, props = {}, ...hijos) => { const e = Object.assign(document.createElement(etiqueta), props); e.append(...hijos); return e; };
const ficha = (i) => { const e = crea('span', { className: 'ficha' }); e.style.setProperty('--c', COLORES[i]); return e; };

// --- Idioma y nombre
$('#idioma').append(...Object.entries(IDIOMAS).map(([v, n]) => new Option(n, v)));
function rotular() {
  traducir();
  $('h1 source').srcset = `rotulo-alto-${idioma()}.svg`;
  $('h1 img').src = `rotulo-${idioma()}.svg`;
  $('h1 img').alt = t('juego');
  $('#idioma').value = idioma();
  $('.idioma b').textContent = idioma().toUpperCase();
  $('#nombre').placeholder = t('sinNombre');
  $('#entrada').setAttribute('aria-label', t('jugar'));
  pintar();
}
$('#idioma').addEventListener('change', (e) => { elegir(e.target.value); rotular(); });
$('#nombre').value = leer(casa, 'isla-nombre') ?? '';
const nombre = () => { const v = $('#nombre').value.trim(); anotar(casa, 'isla-nombre', v); return v; };
$('#nombre').addEventListener('change', nombre);
$('#ano').textContent = new Date().getFullYear();

let quitarAviso = 0;
function avisar(texto, fijo = false) {
  clearTimeout(quitarAviso);
  $('#aviso').hidden = !texto;
  $('#aviso').textContent = texto ?? '';
  if (texto && !fijo) quitarAviso = setTimeout(() => avisar(null), 4500);
}

// --- Partida en este aparato
const hayGuardada = () => { try { return !!localStorage.getItem('fireball-isla-1'); } catch { return false; } };
function jugar(cpu, nombres) {
  if (hayGuardada() && !confirm(t('perder'))) return;
  anotar(pestana, 'isla-nueva', { cpu, nombres });
  location.href = 'juego.html';
}
let filas = leer(casa, 'isla-mesa') ?? [{ n: '', cpu: false }, { n: '', cpu: false }];
if (!Array.isArray(filas) || filas.length < 2 || filas.length > 4) filas = [{ n: '', cpu: false }, { n: '', cpu: false }];
function pintarMesa() {
  $('#filas').replaceChildren(...filas.map((f, i) => {
    const quien = crea('select', { onchange: (e) => { f.cpu = e.target.value === '1'; pintarMesa(); } }, new Option(t('persona'), '0'), new Option(t('ordenador'), '1'));
    quien.value = f.cpu ? '1' : '0';
    quien.setAttribute('aria-label', t('color' + i));
    const n = crea('input', { value: f.cpu ? '' : f.n, disabled: f.cpu, maxLength: 14, placeholder: t('color' + i), autocomplete: 'off', spellcheck: false, oninput: (e) => { f.n = e.target.value; } });
    n.setAttribute('aria-label', `${t('nombre')}: ${t('color' + i)}`);
    return crea('li', {}, ficha(i), n, quien);
  }));
  $('#menos').disabled = filas.length <= 2;
  $('#mas').disabled = filas.length >= 4;
}
$('#local').addEventListener('click', () => { if (!filas[0].n) filas[0].n = nombre(); pintarMesa(); $('#mesa').showModal(); });
$('#mas').addEventListener('click', () => { filas.push({ n: '', cpu: false }); pintarMesa(); });
$('#menos').addEventListener('click', () => { filas.pop(); pintarMesa(); });
$('#jugar-local').addEventListener('click', () => { anotar(casa, 'isla-mesa', filas); jugar(filas.map((f) => f.cpu), filas.map((f) => (f.cpu ? '' : f.n.trim()))); });
$('#seguir').addEventListener('click', () => { location.href = 'juego.html'; });

// --- Salas
const url = new URL(location.href);
let invitacion = (url.searchParams.get('sala') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || null;
const aviso = url.searchParams.get('aviso');
let sesion = leer(pestana, 'isla-sesion'), copia = leer(casa, 'isla-sesion'); // { sala, token }
if (invitacion && !sesion && copia?.sala === invitacion && Date.now() - (copia.latido ?? 0) > 5000) sesion = copia; // el móvil cerró la pestaña
let ws = null, vista = null, pendiente = null, intento = 0, llave = null, cerrada = false;
if (aviso === 'noexiste') { avisar(t('noexiste')); recordar(null); }
history.replaceState(null, '', location.pathname);

function recordar(s) {
  sesion = s;
  anotar(pestana, 'isla-sesion', s);
  copia = s && { ...s, latido: Date.now() };
  anotar(casa, 'isla-sesion', copia);
}
setInterval(() => { if (vista && sesion) anotar(casa, 'isla-sesion', { ...sesion, latido: Date.now() }); }, 2000);
const nuevaLlave = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

function conectar() {
  const yo = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  yo.onopen = () => {
    intento = 0;
    avisar(null);
    const m = pendiente ?? (vista && sesion && { t: 'entrar', volver: true, ...sesion });
    pendiente = null;
    if (m) yo.send(JSON.stringify(m));
  };
  yo.onmessage = (e) => { if (ws === yo) llega(JSON.parse(e.data)); };
  yo.onclose = () => {
    if (ws !== yo) return;
    ws = null;
    if (cerrada || (!vista && !pendiente)) return;
    avisar(t('reconectando'), true);
    setTimeout(() => { if (!ws) conectar(); }, Math.min(8000, 500 * 2 ** intento++));
  };
}
function mandar(m) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
  else { pendiente = m; if (!ws) conectar(); }
}
function pedir(m) { cerrada = false; llave = nuevaLlave(); mandar({ ...m, nombre: nombre(), token: llave }); }
const aLaIsla = (sala) => { cerrada = true; location.href = 'juego.html?sala=' + sala; };

function llega(m) {
  if (m.t === 'sala') {
    if (!sesion || sesion.sala !== m.codigo) { if (!llave) return; recordar({ sala: m.codigo, token: llave }); }
    if (!vista) precargar();
    vista = m;
    invitacion = null;
    return pintar();
  }
  if (m.t === 'empieza') return aLaIsla(m.codigo);
  if (m.t === 'fuera') { vista = null; recordar(null); return pintar(); }
  if (m.t === 'sustituido') { cerrada = true; vista = null; avisar(t('otraPestana'), true); return pintar(); }
  if (m.t === 'error') {
    if (['noexiste', 'llena', 'empezada', 'lleno', 'muchas', 'servidor'].includes(m.error)) avisar(t(m.error));
    if (['noexiste', 'llena', 'empezada'].includes(m.error)) { if (m.error === 'noexiste' && sesion) recordar(null); vista = null; invitacion = null; pintar(); }
  }
}
/** Mientras se espera a los demás, el navegador se va bajando la isla. */
let precargada = false;
async function precargar() {
  if (precargada || navigator.connection?.saveData) return;
  precargada = true;
  try {
    const pag = await (await fetch('juego.html')).text(), js = await (await fetch('isla.js')).text();
    for (const f of [...[...pag.matchAll(/([\w-]+\.\w+\.bin):/g)].map((x) => x[1]), ...[...js.matchAll(/"datos\/([\w-]+\.\w+\.\w+)"/g)].map((x) => x[1])]) await (await fetch('datos/' + f)).arrayBuffer();
  } catch { precargada = false; }
}

$('#entrada').addEventListener('click', (e) => {
  const ir = e.target.closest('[data-ir]')?.dataset.ir;
  if (ir === 'ya') jugar([false, true, true, true], [nombre()]);
  if (ir === 'rapida') pedir({ t: 'rapida' });
  if (ir === 'crear') pedir({ t: 'crear' });
  if (ir === 'aceptar') pedir({ t: 'entrar', sala: invitacion });
  if (ir === 'otra') { invitacion = null; pintar(); }
});
$('#con-codigo').addEventListener('submit', (e) => {
  e.preventDefault();
  const c = $('#codigo').value.toUpperCase().replace(/[^A-Z]/g, '');
  if (c.length === 5) pedir({ t: 'entrar', sala: c }); else $('#codigo').focus();
});
$('#volver').addEventListener('click', () => { sesion ??= copia; recordar(sesion); cerrada = false; mandar({ t: 'entrar', volver: true, ...sesion }); });
$('#mas-bot').addEventListener('click', () => mandar({ t: 'bot', poner: true }));
$('#menos-bot').addEventListener('click', () => mandar({ t: 'bot', poner: false }));
$('#empezar').addEventListener('click', () => mandar({ t: 'empezar' }));
$('#salir').addEventListener('click', () => mandar({ t: 'salir' }));
async function pasar(enlace, texto, boton, clave) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: t('juego'), text: texto, url: enlace }); } catch {} return; }
  try { await navigator.clipboard.writeText(enlace); boton.textContent = t('copiado'); setTimeout(() => { boton.textContent = t(clave); }, 1800); } catch { avisar(enlace, true); }
}
$('#copiar').addEventListener('click', () => pasar(`${location.origin}/?sala=${vista.codigo}`, t('invitacionWeb'), $('#copiar'), 'copiar'));
$('#compartir').addEventListener('click', () => pasar(`${location.origin}/`, t('invitacionWeb'), $('#compartir'), 'compartirWeb'));

// --- Pintar
function pintar() {
  $('#entrada').hidden = !!vista;
  $('#sala').hidden = !vista;
  if (vista) return pintarSala();
  $('#modos').hidden = !!invitacion;
  $('#aceptar').hidden = $('#invitacion').hidden = !invitacion;
  if (invitacion) $('#invitacion').textContent = quienInvita ? t('reto', quienInvita) : t('invitado');
  $('#seguir').hidden = !hayGuardada();
  const mia = sesion ?? copia;
  $('#volver').hidden = !mia;
  if (mia) $('#volver').textContent = t('volver', mia.sala);
  pintarAhora();
}
const deQuien = (p, i) => (p.bot ? t('ordenador') : p.nombre || t('color' + i));
function pintarSala() {
  const v = vista, jefe = v.plazas.findIndex((p) => !p.bot);
  $('#sala-titulo').textContent = t(v.publica ? 'salaPublica' : 'tuSala');
  $('#sala-codigo').textContent = v.codigo;
  $('#plazas').replaceChildren(...[0, 1, 2, 3].map((i) => {
    const p = v.plazas[i];
    if (!p) return crea('li', { className: 'libre' }, ficha(i), t('libre'));
    return crea('li', { className: p.conectado ? '' : 'lejos' }, ficha(i), crea('b', { textContent: deQuien(p, i) }), crea('small', { textContent: i === v.yo ? t('tu') : p.conectado ? '' : t('lejos') }));
  }));
  $('#de-anfitrion').hidden = $('#empezar').hidden = !v.manda;
  $('#mas-bot').disabled = v.plazas.length >= 4;
  $('#menos-bot').disabled = !v.plazas.some((p) => p.bot);
  $('#empezar').disabled = v.plazas.length < 2;
  $('#sala-nota').textContent = !v.manda ? t('esperaA', deQuien(v.plazas[jefe], jefe)) : t(v.plazas.length < 2 ? 'faltan' : 'cuando');
}
let ahora = { salas: [], partidas: 0 }, quienInvita = '';
function pintarAhora() {
  $('#ahora').replaceChildren(...ahora.salas.map((s) => crea('button', { type: 'button', onclick: () => pedir({ t: 'entrar', sala: s.codigo }) }, crea('span', { textContent: t('salaDe', s.nombre || t('sinNombre')) }), crea('span', { textContent: t('de4', s.n) }))), ...(ahora.partidas ? [crea('span', { textContent: t('enJuego', ahora.partidas) })] : []));
}
async function preguntar() {
  if (vista || document.hidden) return;
  try { ahora = await (await fetch('api/ahora')).json(); if (!vista) pintarAhora(); } catch {}
}
setInterval(preguntar, 8000);
document.addEventListener('visibilitychange', preguntar);
// Al volver atrás desde la partida, el navegador enseña la página tal como estaba
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

// --- Ventanas del pie
const enlace = (texto, href) => crea('a', { textContent: texto, href, target: '_blank', rel: 'noopener' });
const HOJAS = {
  reglas: () => reglas[idioma()].flatMap(([a, b]) => [crea('h3', { textContent: a }), crea('p', { textContent: b })]),
  creditos: () => [
    [t('cJuego'), t('pie')], [t('cRelieve'), t('cRelieveT'), 'printables.com', 'https://www.printables.com/model/1697327-fireball-island-board-scan'],
    [t('cFiguras'), t('cFigurasT'), 'thingiverse.com', 'https://www.thingiverse.com/thing:7128585'], [t('cPuentes'), t('cPuentesT'), 'thingiverse.com', 'https://www.thingiverse.com/thing:3891197'],
    [t('cCartas'), t('cCartasT')], [t('cSonido'), t('cSonidoT')], [t('cLetras'), t('cLetrasT')],
  ].flatMap(([a, b, e, h]) => [crea('h3', { textContent: a }), crea('p', {}, b, ...(e ? [' ', enlace(e, h)] : []))]),
  privacidad: () => [crea('ul', {}, ...t('priv').map((x) => crea('li', { textContent: x })))],
};
document.querySelector('.pie').addEventListener('click', (e) => {
  const h = e.target.closest('[data-hoja]')?.dataset.hoja;
  if (!h) return;
  $('#hoja-titulo').textContent = t(h);
  $('#hoja-texto').replaceChildren(...HOJAS[h]());
  $('#hoja').showModal();
  $('#hoja-texto').scrollTop = 0;
});
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });

// --- Pavesas
$('.ascuas').append(...Array.from({ length: 14 }, (_, i) => {
  const e = document.createElement('i'), a = (n) => (Math.sin(i * 91.7 + n * 37.1) + 1) / 2;
  e.style.cssText = `left:${31 + a(1) * 4}%;top:${41 + a(2) * 4}%;--g:${2 + a(3) * 4}px;--s:${4 + a(4) * 5}s;--d:${-a(5) * 9}s;--x:${(a(6) - 0.4) * 160}px`;
  return e;
}));

rotular();
preguntar();
// Una sala que me esperaba (recarga, o vuelta de la isla antes de empezar)
if (invitacion && sesion?.sala === invitacion) mandar({ t: 'entrar', volver: true, ...sesion });
