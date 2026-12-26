**English** · [Español](README.es.md)

# Bola de Fuego

A free, unofficial 3D browser remake of the 1986 board game *Fireball Island*. Climb the volcano, grab the jewel and run for the dock while your rivals roll fireballs at you.

![Start page, with the island seen from the air](capturas/portada.jpg)

- **2 to 4 players**: online in rooms, several people on one screen, or against the computer.
- **A real 3D island** you can turn and zoom, with rolling fireballs, shaking bridges and sharks exploring the ocean.
- **No sign-up, no ads, no cookies.** Works on desktop and mobile.
- **Six languages, six names**: *Bola de Fuego* in Spanish, *Fireball* in English, *Boule de Feu* in French, *Feuerkugel* in German, *Palla di Fuoco* in Italian and *Bola de Fogo* in Portuguese.
- **Beginner tips** that point at the right place the first time each thing matters. Turn them on or off in the rules.
- **Your cards, offered when they matter:** a box tells you which ones you can use right now and what they do, on your turn and on your rivals'.
- Music and sound effects synthesised live by the game.

![A game in progress](capturas/partida.jpg)

> This is a personal, non-profit fan project. It is not affiliated with, endorsed by or sponsored by Milton Bradley, Hasbro or any other rights holder. *Fireball Island* is a trademark of its owners.

## How to play

Take the jewel from the summit and carry it to the dock. Whoever enters the dock with the jewel wins.

- **Your turn.** Roll the die and move that many spaces in any direction. End on a dark space and you draw a card.
- **Jewel holder.** Pick it up in the ruins first: without it you can neither take nor steal the jewel.
- **Stealing.** Pass over the space of the player carrying the jewel and it is yours, except in a cave.
- **Roll a 1** and you must launch a fireball. It knocks down everyone in its path, and whoever carries the jewel drops it.
- **Caves** send you to another cave chosen by the die.
- **Cards** give you extra turns, fireballs, bigger rolls and ways to spoil your rivals' plans.

The full rules are inside the game.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/Greengoblin007/bola-de-fuego.git
cd bola-de-fuego
npm install
npm start
```

Then open <http://localhost:3006>. Set `PORT` and `HOST` to change the address. `npm test` plays whole games against the engine and the server.

## How it works

| Folder | What is in it |
|---|---|
| `web/` | Everything the browser loads: the start page (`index.html`, `portada.*`, `textos.js`) and the game (`juego.html`, `isla.js`, `datos/`). Plain JavaScript and WebGL 2, no framework and no build step. |
| `servidor/` | `servidor.js` serves the site and runs the rooms over WebSocket. `motor.js` plays the online games. |
| `pruebas/` | Tests for the engine and the server. |
| `fuente/` | Generates the logo and the rules shown on the start page. |

- **One set of rules.** The server runs the same code as `web/isla.js`, without the graphics.
- **No peeking.** Dice and deck live on the server, and each player only receives their own hand.
- **Games survive.** You can reload, lose your connection or restart the server and carry on. After 40 seconds away, the computer plays for you until you return.
- **Turn clock.** 60 seconds per turn and 20 to answer a card, only when two or more people are connected.

Games in progress are kept in `data/`, which holds the players' keys and must never be shared. To publish the site with pm2 and a Cloudflare tunnel, see `ecosystem.config.cjs`.

## Credits

| Piece | Author | Licence |
|---|---|---|
| Original board game, *Fireball Island* (1986) | Designed by Chuck Kennedy and Bruce Lund, published by Milton Bradley | Belongs to its owners |
| Illustrations on the card faces | Milton Bradley, from the original 1986 game | © their owners, **not** free to reuse |
| Island terrain: [Fireball Island Board Scan](https://www.printables.com/model/1697327-fireball-island-board-scan) | brimstone326 | [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/) |
| Player figures: [Fireball Island Replacement Figure](https://www.thingiverse.com/thing:7128585) | EPrinter123, based on squar3d's figure | [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/) |
| Demon head, bridges and jewel holder: [Fireball Island 1986 Bridges, Token holder, and Vulkar Head](https://www.thingiverse.com/thing:3891197) | B1inkfish | [CC BY-NC](https://creativecommons.org/licenses/by-nc/4.0/) |
| [Nunito](https://github.com/googlefonts/nunito) typeface | Vernon Adams and contributors | [SIL OFL 1.1](https://openfontlicense.org) |
| [Bungee](https://github.com/djrrb/Bungee) typeface | David Jonathan Ross | [SIL OFL 1.1](https://openfontlicense.org) |
| [ws](https://github.com/websockets/ws) library | Einar Otto Stangvik and contributors | MIT |
| Logo, card back, sound, music and game code | This project, made with [Claude Code](https://claude.com/claude-code) | Code: [MIT](LICENSE) |

**Changes made to the 3D models.** The terrain was straightened, simplified and repainted. The figures were simplified and coloured. The demon, bridges and jewel holder were coloured, resized and, in the demon's case, animated.

## Licence

The **source code** is under the [MIT licence](LICENSE). The pieces by other people keep their own licences:

- The terrain and the figures are share-alike: if you adapt them, share the result under the same licence.
- The demon, the bridges and the jewel holder are for **non-commercial use only**, so the game as a whole cannot be sold or carry ads.
- The card illustrations are not ours to license.

If you own the rights to any of this and want it changed or removed, please open an issue.
