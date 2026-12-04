import { defineConfig } from 'astro/config';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';

const interfacesUrl = new URL('./src/interfaces/', import.meta.url);
const interfacesRuta = fileURLToPath(interfacesUrl);
const servicios = new Set([
  'arbitraje',
  'capacitaciones',
  'conciliacion',
  'jprd',
]);

function rutasDesdeInterfaces() {
  return {
    name: 'rutas-desde-interfaces',
    hooks: {
      'astro:config:setup': ({ injectRoute, addWatchFile }) => {
        addWatchFile(interfacesUrl);

        const interfaces = readdirSync(interfacesRuta, { withFileTypes: true })
          .filter((entrada) => entrada.isDirectory())
          .map((entrada) => entrada.name)
          .filter((nombre) =>
            existsSync(new URL(`./${nombre}/index.astro`, interfacesUrl)),
          )
          .sort();

        for (const nombre of interfaces) {
          const entrypoint = new URL(
            `./src/interfaces/${nombre}/index.astro`,
            import.meta.url,
          );

          if (nombre === 'inicio') {
            injectRoute({ pattern: '/', entrypoint, prerender: true });
            injectRoute({ pattern: '/inicio', entrypoint, prerender: true });
            continue;
          }

          const pattern = servicios.has(nombre)
            ? `/servicios/${nombre}`
            : `/${nombre}`;

          injectRoute({ pattern, entrypoint, prerender: true });
        }
      },
    },
  };
}

export default defineConfig({
  output: 'static',
  integrations: [rutasDesdeInterfaces()],

  build: {
    format: 'file',
  },

  vite: {
    plugins: [tailwindcss()],
  },
});