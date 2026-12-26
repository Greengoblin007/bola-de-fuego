// Partidas enteras con personas que piden cosas al azar, válidas o no: el motor no se atasca,
// no pierde cartas y no enseña a nadie las manos ajenas.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearMotor } from '../servidor/motor.js';

const SITIOS = [...Array.from({ length: 120 }, (_, i) => i + 1), 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'V', 'D', 'S'];
const CARTAS = ['otra', 'bola', 'repite', 'doble', 'atras1', 'atras2', 'atras3', 'falsa', 'avanza4', 'avanza5', 'avanza6', 'anula', 'roba', 'talis'];
const uno = (v) => v[Math.floor(Math.random() * v.length)];

function mirar(m, manos) {
  for (const j of manos) {
    const f = m.foto(j, null);
    f.men.forEach((x, i) => assert.equal(Array.isArray(x.hand), i === j, 'solo se ve la mano propia'));
    assert.ok(f.men.every((x) => (x.hand.length ?? x.hand) <= 4));
    assert.equal(f.deck + f.pile + f.men.reduce((s, x) => s + (x.hand.length ?? x.hand), 0), 48);
  }
}

async function partida(cpu, { empujar = 0.5, reanudar = false } = {}) {
  const n = cpu.length, guardado = { texto: null }, todos = Array.from({ length: 4 }, (_, i) => cpu[i] ?? true);
  let avisos = 0;
  const nuevo = () => crearMotor({ velocidad: 400, guardado, emite: (q, a, solo, suyo) => { avisos++; if (q === 'vuela') { assert.equal(a.length, 1); assert.equal(solo, a[0]); assert.ok(CARTAS.includes(suyo[1])); } }, cambia() {} });
  let m = nuevo(), quieto = 0, antes = '';
  m.nueva(n, [...todos], ['Ana', '', 'Leo', '']);
  const personas = cpu.flatMap((c, i) => (c ? [] : [i])), fin = Date.now() + 40_000;
  while (!m.acabada) {
    assert.ok(Date.now() < fin, 'la partida no acaba: ' + m.momento);
    await new Promise((r) => setTimeout(r, 2));
    quieto = m.momento === antes ? quieto + 1 : 0;
    antes = m.momento;
    assert.ok(quieto < 1500, 'atascada: ' + m.momento);
    if (reanudar && Math.random() < 0.01 && guardado.texto) { // un reinicio del servidor a media partida
      const t = guardado.texto;
      m.parar();
      m = nuevo();
      assert.ok(m.carga([...todos], ['Ana', '', 'Leo', '']), 'no se recupera ' + t.slice(0, 200));
    }
    for (const j of personas) {
      if (Math.random() < empujar) { m.empuja(j); continue; }
      if (Math.random() < 0.15) m.orden(j, { t: 'carta', c: uno(CARTAS), a: uno([0, 1, 2, 3, 9, undefined]) });
      const f = m.foto(j, null);
      if (f.phase === 'pick' && f.turn === j) { for (const s of [...SITIOS].sort(() => Math.random() - 0.5)) m.orden(j, { t: 'ir', n: s }); } else if (f.phase === 'aim' && f.shooter === j) m.orden(j, { t: 'bola', k: uno(f.aims) });
      else m.orden(j, uno([{ t: 'tirar' }, { t: 'cueva' }, { t: 'resp', v: uno([0, 1]) }, { t: 'ir', n: 99 }, { t: 'bola', k: 77 }, { t: 'nada' }, null]));
    }
    mirar(m, personas);
  }
  m.parar();
  assert.ok(avisos > 50);
}

test('dos personas y dos ordenadores', () => partida([false, true, false, true]), { timeout: 60_000 });
test('cuatro personas', () => partida([false, false, false, false]), { timeout: 60_000 });
test('nadie anula ni repite en una mesa sin ordenadores: se sigue', async () => {
  const guardado = { texto: null }, m = crearMotor({ velocidad: 400, guardado, emite() {}, cambia() {} });
  m.nueva(2, [false, false, true, true], ['', '', '', '']);
  const fin = Date.now() + 40_000, vistas = new Set();
  let seguidas = 0;
  while (seguidas < 6 && Date.now() < fin) {
    const f = m.foto(0, null);
    if (f.phase === 'over') { seguidas++; m.nueva(2, [false, false, true, true], ['', '', '', '']); }
    // cada uno contesta una sola vez: después, tiene que seguir sola
    if (m.momento !== vistas.ultimo) { vistas.ultimo = m.momento; vistas.add(f.phase); m.decide().forEach((j) => m.empuja(j)); vistas.t = Date.now(); }
    assert.ok(Date.now() - vistas.t < 3000, 'parada en ' + m.momento);
    await new Promise((r) => setTimeout(r, 2));
  }
  assert.ok(vistas.has('react') || vistas.has('repe'));
  m.parar();
}, { timeout: 60_000 });
test('dos personas, con reinicios', () => partida([false, false], { reanudar: true }), { timeout: 60_000 });
test('una persona que no hace nada: el tiempo juega por ella', async () => {
  const guardado = { texto: null }, m = crearMotor({ velocidad: 400, guardado, emite() {}, cambia() {} });
  m.nueva(3, [false, true, true, true], ['', '', '', '']);
  const fin = Date.now() + 40_000;
  while (!m.acabada && Date.now() < fin) { await new Promise((r) => setTimeout(r, 5)); m.decide().forEach((j) => m.empuja(j)); }
  assert.ok(m.acabada, m.momento);
  m.parar();
});
test('el reloj de la partida: se para en pausa, sobrevive a un reinicio y empieza de cero en otra', async () => {
  const guardado = { texto: null }, nuevo = () => crearMotor({ velocidad: 400, guardado, emite() {}, cambia() {} });
  const espera = (ms) => new Promise((r) => setTimeout(r, ms)), crono = () => m.foto(0, null).crono;
  let m = nuevo();
  m.nueva(2, [false, false, true, true], ['', '', '', '']);
  const fin = Date.now() + 10_000; // hasta que haya algo guardado
  while (m.foto(0, null).phase !== 'roll' && Date.now() < fin) { for (const j of [0, 1]) m.orden(j, { t: 'tirar' }); await espera(5); }
  await espera(120);
  assert.ok(crono() >= 120);
  m.pausa(true);
  const parado = crono();
  await espera(120);
  assert.equal(crono(), parado);
  m.parar();
  m = nuevo();
  assert.ok(m.carga([false, false, true, true], ['', '', '', '']));
  m.pausa(true);
  assert.ok(crono() >= parado && crono() < parado + 100, `${parado} → ${crono()}`);
  m.pausa(false);
  m.nueva(2, [false, false, true, true], ['', '', '', '']);
  assert.ok(crono() < 100);
  m.parar();
});
test('en el turno del ordenador se deja un momento para jugar «Rival atrás», y «Ahora no» lo acorta', async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  // Partidas al azar hasta que se ofrezca: con cartas y dados al azar, alguna de las primeras lo hace
  for (let q = 0; q < 60; q++) {
    const m = crearMotor({ velocidad: 40, guardado: { texto: null }, emite() {}, cambia() {} });
    m.nueva(3, [false, true, true, true], ['', '', '', '']);
    const fin = Date.now() + 4000;
    while (Date.now() < fin && !m.acabada) {
      const f = m.foto(0, null);
      if (f.frena) {
        assert.ok(f.frena <= 7000 && f.turn !== 0);
        const antes = m.momento;
        m.orden(0, { t: 'nouso' });
        assert.equal(m.foto(0, null).frena, 0);
        await espera(90); // 1300 ms a 40×, con margen; sin el «ahora no» serían 175
        assert.notEqual(m.momento, antes);
        m.parar();
        return;
      }
      if (f.phase === 'pick' && f.turn === 0) for (const s of SITIOS) m.orden(0, { t: 'ir', n: s });
      else if (f.phase === 'aim' && f.shooter === 0) m.orden(0, { t: 'bola', k: f.aims[0] });
      else if (f.turn === 0 || f.phase === 'repe') m.orden(0, { t: 'tirar' });
      else if (f.phase === 'react') m.orden(0, { t: 'resp', v: 0 });
      await espera(2);
    }
    m.parar();
  }
  assert.fail('no se ha ofrecido en ninguna partida');
}, { timeout: 60_000 });
