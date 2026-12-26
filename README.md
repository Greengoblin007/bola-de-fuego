# Bola de Fuego, en línea

Juego de mesa en 3D para el navegador, de 2 a 4 jugadores: online por salas, varios en la misma pantalla o contra el ordenador. En español, inglés, francés, alemán, italiano y portugués.

```
npm install
npm start          # http://localhost:3006  (PORT y HOST para cambiarlo)
npm test
```

- `web/` lo que ve el jugador: la portada (`index.html`, `portada.*`, `textos.js`) y la partida (`juego.html`, `isla.js`, `datos/`).
- `servidor/servidor.js` sirve la web y lleva las salas. `servidor/motor.js` juega las partidas con el mismo código de `web/isla.js`: las reglas están escritas una sola vez. Los dados, el mazo y las cartas de los demás no salen del servidor.
- `data/salas.json` guarda las partidas en curso para que un reinicio no las corte. Lleva las llaves de los jugadores: no se comparte ni se sube a ningún sitio.
- `fuente/` genera el rótulo (`rotulo.py`) y los textos de las reglas de la portada (`reglas.mjs`).

Tiempos: 60 s por turno y 20 s para anular o repetir, solo si hay dos personas o más conectadas. Tras tres turnos sin contestar, o 40 s sin conexión, juega el ordenador hasta que la persona vuelva.

## Publicarla

Como Hotel y Oro Negro: pm2 y un túnel de Cloudflare con nombre propio.

1. En el panel de Cloudflare, crear un túnel llamado `boladefuego`, con la ruta «dominio → `http://localhost:3006`», y guardar su token en `data/tunnel-token` con permisos `600`.
2. Escribir el dominio en `DOMINIO`, arriba en `ecosystem.config.cjs`.
3. `pm2 start ecosystem.config.cjs && pm2 save`

Para actualizarla: `npm test && pm2 restart boladefuego-server` (las partidas en curso continúan). Para retirarla: `pm2 delete boladefuego-server boladefuego-domain && pm2 save`.

Los puentes y el portajoyas son CC BY-NC: solo se pueden usar sin ánimo de lucro.
