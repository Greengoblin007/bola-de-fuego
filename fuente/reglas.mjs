// Saca los textos de las reglas del propio juego (web/isla.js) para la ventana de la portada: se escriben una sola vez.
import { readFileSync, writeFileSync } from 'node:fs';
const web = new URL('../web/', import.meta.url), js = readFileSync(new URL('isla.js', web), 'utf8');
const idiomas = ['es', 'en', 'fr', 'de', 'it', 'pt'], sal = Object.fromEntries(idiomas.map((l) => [l, []]));
for (let i = 0; i < 7; i++) {
  const lee = (k) => new Function('return ' + js.match(new RegExp(`(?:^|,\\n|\\n)${k}:(\\[.*?\\])(?:,\\n|\\}\\))`))[1])();
  const t = lee('r_t' + i), p = lee('r_p' + i);
  if (t.length !== 6 || p.length !== 6) throw new Error('faltan idiomas en las reglas ' + i);
  idiomas.forEach((l, k) => sal[l].push([t[k], p[k]]));
}
writeFileSync(new URL('reglas.js', web), `// Generado por fuente/reglas.mjs a partir de isla.js\nexport default ${JSON.stringify(sal, null, 1)};\n`);
