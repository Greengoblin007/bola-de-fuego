[English](README.md) · **Español**

# Bola de Fuego

Versión en 3D para el navegador, gratuita y no oficial, del juego de mesa *Fireball Island* (1986). Sube al volcán, coge la joya y corre al muelle mientras tus rivales te lanzan bolas de fuego.

![Portada, con la isla vista desde el aire](capturas/portada-es.jpg)

- **De 2 a 4 jugadores**: online por salas, varios en la misma pantalla o contra el ordenador.
- **Una isla en 3D** que puedes girar y acercar, con bolas de fuego que ruedan, puentes que se tambalean y tiburones que exploran el océano.
- **Sin registro, sin publicidad y sin cookies.** En ordenador y en móvil.
- **Seis idiomas, seis nombres**: *Bola de Fuego* en español, *Fireball* en inglés, *Boule de Feu* en francés, *Feuerkugel* en alemán, *Palla di Fuoco* en italiano y *Bola de Fogo* en portugués.
- **Consejos para principiantes** que señalan el sitio justo la primera vez que hace falta. Se activan y desactivan en las reglas.
- **Las cartas, cuando hacen falta:** un aviso dice cuáles puedes usar en ese momento y qué hacen, en tu turno y en el de los rivales.
- Música y efectos que toca el propio juego.

![Una partida en marcha](capturas/partida-es.jpg)

> Es un proyecto personal de aficionados, sin ánimo de lucro. No está afiliado, aprobado ni patrocinado por Milton Bradley, Hasbro ni ningún otro titular de derechos. *Fireball Island* es una marca de sus propietarios.

## Cómo se juega

Coge la joya de la cima y llévala al muelle. Gana quien entre en el muelle con la joya.

- **Tu turno.** Tira el dado y avanza ese número de casillas, en la dirección que quieras. Si acabas en una casilla oscura, robas una carta.
- **El portajoyas.** Recógelo antes en las ruinas: sin él no puedes coger ni robar la joya.
- **Robar.** Pasa por la casilla de quien lleva la joya y será tuya, salvo en una cueva.
- **Si sacas un 1**, tienes que lanzar una bola de fuego. Tumba a todos los de su camino, y quien lleve la joya la suelta.
- **Las cuevas** te llevan a otra cueva, la que diga el dado.
- **Las cartas** dan turnos extra, bolas de fuego, tiradas mejores y formas de fastidiar a los demás.

Las reglas completas están dentro del juego.

## Móntalo en tu equipo

Necesitas [Node.js](https://nodejs.org) 22 o posterior.

```bash
git clone https://github.com/Greengoblin007/bola-de-fuego.git
cd bola-de-fuego
npm install
npm start
```

Después abre <http://localhost:3006>. Con `PORT` y `HOST` cambias la dirección. `npm test` juega partidas enteras contra el motor y el servidor.

## Cómo está hecho

| Carpeta | Qué contiene |
|---|---|
| `web/` | Lo que carga el navegador: la portada (`index.html`, `portada.*`, `textos.js`) y la partida (`juego.html`, `isla.js`, `datos/`). JavaScript y WebGL 2, sin framework ni compilación. |
| `servidor/` | `servidor.js` sirve la web y lleva las salas por WebSocket. `motor.js` juega las partidas online. |
| `pruebas/` | Pruebas del motor y del servidor. |
| `fuente/` | Genera el rótulo y las reglas que enseña la portada. |

- **Las reglas, una sola vez.** El servidor ejecuta el mismo código de `web/isla.js`, sin gráficos.
- **Sin trampas.** Los dados y el mazo están en el servidor, y cada jugador recibe solo sus cartas.
- **Las partidas aguantan.** Puedes recargar, perder la conexión o reiniciar el servidor y seguir. A los 40 segundos sin conexión juega el ordenador hasta que vuelvas.
- **Reloj.** 60 segundos por turno y 20 para responder a una carta, solo con dos o más personas conectadas.

## Publicarlo

Con pm2 y un túnel de Cloudflare con nombre propio:

1. En el panel de Cloudflare, crea un túnel con la ruta «dominio → `http://localhost:3006`» y guarda su token en `data/tunnel-token`, con permisos `600`.
2. Escribe el dominio en `DOMINIO`, al principio de `ecosystem.config.cjs`.
3. `pm2 start ecosystem.config.cjs && pm2 save`

Para actualizar: `npm test && pm2 restart boladefuego-server`. Para retirarlo: `pm2 delete boladefuego-server boladefuego-domain && pm2 save`.

La carpeta `data/` guarda las partidas en curso y las llaves de los jugadores: no la compartas nunca.

## Créditos

| Pieza | Autoría | Licencia |
|---|---|---|
| Juego de mesa original, *Fireball Island* (1986) | Diseñado por Chuck Kennedy y Bruce Lund, publicado por Milton Bradley | De sus propietarios |
| Ilustraciones de las cartas | Milton Bradley, del juego original de 1986 | © de sus propietarios, **no** reutilizables |
| Relieve de la isla: [Fireball Island Board Scan](https://www.printables.com/model/1697327-fireball-island-board-scan) | brimstone326 | [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/deed.es) |
| Figuras de los jugadores: [Fireball Island Replacement Figure](https://www.thingiverse.com/thing:7128585) | EPrinter123, a partir de la de squar3d | [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/deed.es) |
| Cabeza del demonio, puentes y portajoyas: [Fireball Island 1986 Bridges, Token holder, and Vulkar Head](https://www.thingiverse.com/thing:3891197) | B1inkfish | [CC BY-NC](https://creativecommons.org/licenses/by-nc/4.0/deed.es) |
| Tipografía [Nunito](https://github.com/googlefonts/nunito) | Vernon Adams y colaboradores | [SIL OFL 1.1](https://openfontlicense.org) |
| Tipografía [Bungee](https://github.com/djrrb/Bungee) | David Jonathan Ross | [SIL OFL 1.1](https://openfontlicense.org) |
| Biblioteca [ws](https://github.com/websockets/ws) | Einar Otto Stangvik y colaboradores | MIT |
| Rótulo, reverso de las cartas, sonido, música y código | Este proyecto, hecho con [Claude Code](https://claude.com/claude-code) | Código: [MIT](LICENSE) |

**Cambios en los modelos 3D.** El relieve está enderezado, simplificado y pintado de nuevo. Las figuras, simplificadas y coloreadas. El demonio, los puentes y el portajoyas, coloreados y ajustados de tamaño, y el demonio además animado.

## Licencia

El **código** tiene [licencia MIT](LICENSE). Las piezas de otras personas conservan la suya:

- El relieve y las figuras son «compartir igual»: si los adaptas, comparte el resultado con la misma licencia.
- El demonio, los puentes y el portajoyas son **solo para uso no comercial**, así que el juego entero no se puede vender ni llevar publicidad.
- Las ilustraciones de las cartas no son nuestras y no podemos licenciarlas.

Si tienes derechos sobre algo de esto y quieres que se cambie o se retire, abre una incidencia.
