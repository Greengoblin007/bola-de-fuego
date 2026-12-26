// Bola de Fuego con pm2, igual que Hotel y Oro Negro (arranca con el Mac y se reinicia solo si se cae):
//   pm2 start ecosystem.config.cjs && pm2 save
// - boladefuego-server: la web y las salas (puerto 3006, solo en este equipo).
// - boladefuego-domain: el túnel de Cloudflare que publica el dominio. La ruta (dominio → http://localhost:3006)
//   se configura en el panel de Cloudflare y el token va en data/tunnel-token (fuera de git).
const { existsSync } = require('node:fs');

const DOMINIO = ''; // sin https://, por ejemplo: midominio.net

if (!DOMINIO) throw new Error('Falta el dominio: escríbelo en DOMINIO, arriba en ecosystem.config.cjs');
if (!existsSync(`${__dirname}/data/tunnel-token`)) throw new Error('Falta el token del túnel: guárdalo en data/tunnel-token');

module.exports = {
  apps: [
    {
      name: 'boladefuego-server',
      cwd: __dirname,
      script: 'servidor/servidor.js',
      env: { NODE_ENV: 'production', PORT: 3006, HOST: '127.0.0.1', DOMINIO },
      autorestart: true,
      restart_delay: 2000,
      kill_timeout: 5000,
    },
    {
      name: 'boladefuego-domain',
      cwd: __dirname,
      script: '/opt/homebrew/bin/cloudflared',
      args: ['tunnel', '--config', `${__dirname}/servidor/cloudflared.yml`, '--no-autoupdate', 'run', '--token-file', `${__dirname}/data/tunnel-token`],
      interpreter: 'none',
      autorestart: true,
      restart_delay: 5000,
    },
  ],
};
