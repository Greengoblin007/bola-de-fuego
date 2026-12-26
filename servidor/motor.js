// El motor de una partida: el mismo código del juego (web/isla.js, desde «game:»), sin pantalla.
// Lo que en el navegador es una animación, aquí es un aviso a los jugadores y una espera igual de larga.
// Así las reglas están escritas una sola vez.
import { randomInt } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const WEB = new URL('../web/', import.meta.url);
const fuente = readFileSync(new URL('isla.js', WEB), 'utf8');
const desde = fuente.indexOf('// ---- game:');
if (desde < 0) throw new Error('web/isla.js no tiene la marca «game:»');
const rutas = readFileSync(new URL('datos/' + readdirSync(new URL('datos/', WEB)).find((f) => f.startsWith('rutas.')), WEB));
const RD = new Float32Array(rutas.buffer.slice(rutas.byteOffset, rutas.byteOffset + rutas.byteLength));

/** Un elemento de página que acepta cualquier cosa y no hace nada. */
const nada = () => new Proxy(function () {}, {
  get: (t, k) => (k in t ? t[k] : k === 'children' ? [nada()] : k === 'querySelectorAll' ? () => [] : k === 'style' || k === 'dataset' ? {} : k === Symbol.toPrimitive ? () => '' : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
const azar = Object.create(Math, { random: { value: () => randomInt(2 ** 32) / 2 ** 32 } });

// Declaradas después de las del juego, estas funciones las sustituyen.
const PARTE_SERVIDOR = `
const pas=new Set;let aviso1=null;
function arranca(){}
function aviso(){}
function boom(){}
function creak(){}
// El reloj de la partida se para mientras no hay nadie conectado
function corre(){const n=performance.now(),d=n-cronoT;cronoT=n;if(won<0&&!leyendo)crono+=d;return crono}
// También sin ningún ordenador en la mesa: es quien sigue cuando nadie quiere anular ni repetir
function bots(){limpia();clearTimeout(botT);if(leyendo||won>=0)return;const a=think(),id=gen,ph=phase;if(a)botT=setTimeout(()=>{if(id==gen&&ph==phase){pasaron();a[1]()}},demora(a[0]))}
// A quién se le da un momento para pensar si juega una carta en el turno del ordenador
function atentos(){return men.flatMap((m,i)=>m.on&&!cpu[i]?[i]:[])}
function snd(n,l){emite('snd',[n,l||0])}
function grande(j,q,h){emite('grande',[j,q,h])}
function espera(){return men.some((m,i)=>m.on&&!cpu[i]&&m.hand.includes('repite')&&!pas.has(i))}
function panel(){if(phase!='repe'&&phase!='react'||ask!==aviso1)pas.clear();aviso1=ask;save();bots();cambia()}
async function rueda(v){const id=gen;phase='anim';msg='';rolling=true;emite('rueda',[v]);panel();await wait(2300);rolling=false;if(id!=gen)return 0;die=v;panel();await wait(450);return id==gen?v:0}
async function hop(m,i,n){const a=m.p,b=at(n,i),L=Math.hypot(b[0]-a[0],b[2]-a[2]);m.n=n;m.p=b.slice();emite('hop',[i,n]);await wait(250+L*600)}
async function warp(m,i,n){m.n=n;m.tr=[];m.p=at(n,i).slice();emite('warp',[i,n]);await wait(540)}
async function cae(j,n,to){men[j].p=at(to,j).slice();emite('cae',[j,n,to]);await wait(n=='W'?700:1210)}
async function alza(j){emite('alza',[j]);await wait(500)}
async function fly(j,c){emite('vuela',[j],j,[j,c]);await wait(cpu[j]?1050:3000)}
function tiembla(i,d){emite('tiembla',[i,d])}
function dispara(k){emite('dispara',[k])}
const vale=m=>m&&typeof m=='object',puedenAnular=()=>men.flatMap((m,q)=>m.on&&!cpu[q]&&q!=ask.by&&m.hand.includes('anula')&&!pas.has(q)?[q]:[]);
/** A quién se espera ahora mismo (solo personas). */
function decide(){if(won>=0)return[];if(phase=='react')return ask.fake?(cpu[ask.by]?[]:[ask.by]):puedenAnular();if(phase=='repe')return men.flatMap((m,i)=>m.on&&!cpu[i]&&m.hand.includes('repite')&&!pas.has(i)?[i]:[]);
if(!['inicio','roll','pick','cave','draw','aim','fin'].includes(phase))return[];const j=phase=='aim'?shooter:turn;return cpu[j]?[]:[j]}
/** Quien podía anular o repetir dice que no: cuando no queda nadie por contestar, se sigue. */
function pasa(j){if(!decide().includes(j))return;pas.add(j);if(phase=='react'&&!decide().length)ask.hum=false;save();bots();cambia()}
return{
nueva(k,c,nombres){cpu=c;NOMB=nombres;nueva(k)},
carga(c,nombres){const ok=load();if(ok){NOMB=nombres;cpu=c;panel()}return ok},
pausa(b){if(leyendo!==b){corre();leyendo=b;panel()}},
asiento(j,b){cpu[j]=b;if(phase=='react'&&ask&&!ask.fake&&!decide().length)ask.hum=false;panel()},
decide,
get acabada(){return won>=0},
get momento(){return[gen,phase,turn,shooter,lver,left,ini?ini.q.length:0,decide().join()].join('|')},
/** Se le ha acabado el tiempo a j: el ordenador decide por él esta vez. */
empuja(j){if(!decide().includes(j))return;if(phase=='react')return ask.fake?askR(1):pasa(j);if(phase=='repe')return pasa(j);if(phase=='fin')return pass(1);if(phase=='draw')return take();if(phase=='inicio')return void sortea();
const antes=cpu;cpu=cpu.map((v,i)=>i==j);let a;try{a=think()}finally{cpu=antes}if(a)a[1]()},
/** Lo que pide el jugador j. Todo se comprueba aquí: lo que no toca, no hace nada. */
orden(j,m){if(!vale(m)||!men[j]||!men[j].on||cpu[j]||won>=0)return;const mio=j==turn,n=men[turn].n;switch(m.t){
case'nouso':{const o=espero(j);if(o){pasos[j].push(o.k);panel()}return}
case'tirar':if(phase=='repe')pasa(j);else if(!mio)return;else if(phase=='inicio')sortea();else if(phase=='fin')pass(1);else if(phase=='draw')take();else if(phase=='cave'||phase=='roll'&&n=='C4')tunnel();else if(phase=='roll')play();return;
case'cueva':if(mio&&phase=='roll'&&cave(n))tunnel();return;
case'ir':if(mio&&phase=='pick'&&opts.has(m.n))go(m.n);return;
case'bola':{if(phase!='aim'||j!=shooter)return;const r=aims.find(q=>q.k===m.k);if(r)aimR(r);return}
case'resp':if(phase!='react')return;if(ask.fake){if(j==ask.by)askR(m.v?1:0)}else pasa(j);return;
case'carta':{const x=men[j].hand.indexOf(m.c);if(x<0||why(j,m.c))return;let a;if(kind(m.c)[0]=='roba'){const o=prey(j);a=o.includes(m.a)?m.a:o[0]}card(j,x,a)}}},
/** Lo que puede ver el jugador j: las manos ajenas, solo cuántas cartas son. */
foto(j,visto){const nuevas=visto==null?acta.length:Math.min(acta.length,lver-visto);
return{ver:lver,crono:Math.round(corre()),frena:frenaK&&espero(j)?Math.max(0,Math.round(frenaT-performance.now())):0,todo:visto==null,acta:nuevas?acta.slice(-nuevas):[],turn,phase,die,msg,gem,gat,bonus,extra,dbl,again,back,rv,src,left,shooter,won,ini,tras,tseq,deck:deck.length,pile:pile.length,aims:phase=='aim'?aims.map(r=>r.k):[],
ask:ask?{by:ask.by,to:ask.to,c:ask.c,t:ask.t,fake:ask.fake,dead:ask.dead,hum:phase=='react'&&!ask.fake&&puedenAnular().includes(j)}:null,paso:phase=='repe'&&pas.has(j),
men:men.map((m,i)=>({n:m.n,on:m.on,tk:m.tk,tr:m.tr,down:m.down,hand:i==j?m.hand:m.hand.length}))}}};`;

const ENTORNO = ['emite', 'cambia', 'localStorage', 'setTimeout', 'clearTimeout', 'setInterval', 'Math', 'RD', 'DUR', 'rest', 'clay', 'g', 'c', '$', 'document', 'matchMedia', 'performance', 'addEventListener', 'window', 'location', 'sessionStorage', 'navigator', 'shots'];
const fabrica = new Function(...ENTORNO, fuente.slice(desde) + PARTE_SERVIDOR);

/**
 * @param emite (aviso, datos, soloA, datosSoloA): avisa a todos, salvo a `soloA`, que recibe los suyos
 * @param cambia hay algo nuevo que enseñar
 * @param guardado { texto }: la última copia de la partida, para sobrevivir a un reinicio
 */
export function crearMotor({ emite, cambia, guardado, velocidad = 1 }) {
  const relojes = new Set();
  let parado = false;
  const poner = (f, ms = 0) => {
    if (parado) return null;
    const r = setTimeout(() => { relojes.delete(r); f(); }, ms / velocidad);
    relojes.add(r);
    return r;
  };
  const quitar = (r) => { if (r) { clearTimeout(r); relojes.delete(r); } };
  const CLAVE = 'fireball-isla-1';
  const caja = { getItem: (k) => (k === CLAVE ? guardado.texto ?? null : null), setItem: (k, v) => { if (k === CLAVE) guardado.texto = v; }, removeItem: (k) => { if (k === CLAVE) guardado.texto = null; } };
  const motor = fabrica(emite, cambia, caja, poner, quitar, () => 0, azar, RD, () => 1000, () => [0, 0, 0], 0, {}, {}, (() => { const e = {}; return (i) => (e[i] ??= nada()); })(),
    { createElement: nada, querySelectorAll: () => [], addEventListener() {} }, () => ({ matches: false }), performance, () => {}, {}, undefined, undefined, { languages: ['es'] }, []);
  motor.parar = () => { parado = true; for (const r of relojes) clearTimeout(r); relojes.clear(); };
  return motor;
}
