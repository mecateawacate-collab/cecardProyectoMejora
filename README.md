# CECARD — sitio web Astro

Migración estática del sitio institucional y del sistema documental de CECARD.

## Requisitos

- Node.js 22 o superior
- npm

## Comandos

```sh
npm install
npm run dev
npm run build
npm run preview
```

El resultado listo para publicar se genera en `dist/`.

## Estructura principal

```text
public/              Recursos estáticos y scripts del navegador
src/components/      Componentes compartidos
src/layouts/         Plantillas generales y del sistema
src/pages/           Rutas del sitio
src/styles/          Estilos globales y por sección
```

Astro está configurado con `build.format: 'file'`, por lo que conserva rutas como
`/sistema.html` y `/servicios/arbitraje.html`, compatibles con el sitio anterior.

## Flujo documental

- `presentacion-solicitudes.html`: presentación pública de solicitudes.
- `mesa-partes.html`: acceso autenticado para presentar escritos en un expediente.
- `seguimiento.html`: acceso autenticado al historial de un expediente.
- `configuracion.html`: ingreso del personal CECARD.
- `control.html`: panel interno de herramientas.

Las integraciones existentes continúan usando sus servicios de Google Apps Script.

