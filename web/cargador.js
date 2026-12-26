// Baja la isla (mallas y rutas) enseñando el progreso y después arranca el juego.
const DATOS = {};
// El nombre y el rótulo, en el idioma de la partida; el reverso de las cartas lo elige juego.css
(() => {
  const juego = { es: 'Bola de Fuego', en: 'Fireball', fr: 'Boule de Feu', de: 'Feuerkugel', it: 'Palla di Fuoco', pt: 'Bola de Fogo' };
  let idi = null;
  try { idi = localStorage.getItem('fireball-isla-1-idioma'); } catch {}
  if (!juego[idi]) idi = (navigator.languages ?? []).map((l) => l.slice(0, 2).toLowerCase()).find((l) => juego[l]) ?? 'en';
  const nombrar = (l) => { document.documentElement.lang = l; document.title = juego[l]; };
  nombrar(idi);
  const rotulo = document.querySelector('#carga img');
  rotulo.src = `rotulo-${idi}.svg`;
  rotulo.alt = juego[idi];
  document.addEventListener('change', (e) => { if (e.target.id === 'idi') nombrar(e.target.value); });
})();
(async () => {
  const yo = document.querySelector('script[data-js]'), caja = document.getElementById('carga'), barra = caja.querySelector('s'), texto = caja.querySelector('span');
  const lista = yo.dataset.bins.split(' ').map((x) => x.split(':')), total = lista.reduce((s, [, n]) => s + +n, 0);
  let llevo = 0;
  try {
    await Promise.all(lista.map(async ([f, n]) => {
      const r = await fetch('datos/' + f);
      if (!r.ok) throw Error(f + ' ' + r.status);
      const b = new Uint8Array(+n), lee = r.body.getReader();
      let p = 0;
      for (;;) {
        const { done, value } = await lee.read();
        if (done) break;
        b.set(value, p);
        p += value.length;
        llevo += value.length;
        barra.style.transform = `scaleX(${llevo / total})`;
      }
      if (p !== +n) throw Error(f + ' incompleto');
      DATOS[f] = b.buffer;
    }));
    const s = document.createElement('script');
    s.src = yo.dataset.js;
    s.onload = () => { caja.remove(); for (const k in DATOS) delete DATOS[k]; };
    document.body.append(s);
  } catch (e) {
    console.error(e);
    const idi = (localStorage.getItem('fireball-isla-1-idioma') || navigator.language).slice(0, 2);
    texto.textContent = { es: 'No se ha podido cargar la isla. Recarga la página.', fr: 'Impossible de charger l’île. Recharge la page.', de: 'Die Insel konnte nicht geladen werden. Lade die Seite neu.', it: 'Impossibile caricare l’isola. Ricarica la pagina.', pt: 'Não foi possível carregar a ilha. Recarrega a página.' }[idi] || 'The island could not be loaded. Reload the page.';
  }
})();
