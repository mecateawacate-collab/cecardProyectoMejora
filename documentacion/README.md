# Sistema CECARD v2.5
**Centro de Conciliación, Arbitraje y Resolución de Disputas**

> Versión `2.5.0-estabilidad-crud` · Astro JS + Google Apps Script + Google Sheets + Google Drive

---

## Índice

1. [Descripción general](#descripción-general)
2. [Arquitectura del sistema](#arquitectura-del-sistema)
3. [Estructura del proyecto](#estructura-del-proyecto)
4. [Módulos y funcionalidades](#módulos-y-funcionalidades)
5. [Base de datos (Google Sheets)](#base-de-datos-google-sheets)
6. [Backend (Google Apps Script)](#backend-google-apps-script)
7. [Frontend (Astro JS)](#frontend-astro-js)
8. [Roles de usuarios](#roles-de-usuarios)
9. [Interruptores de seguridad](#interruptores-de-seguridad)
10. [Configuración y despliegue](#configuración-y-despliegue)
11. [Mantenimiento](#mantenimiento)
12. [Convenciones de código](#convenciones-de-código)

---

## Descripción general

CECARD es un sistema web integral para la gestión documental de un centro de conciliación y arbitraje. Permite:

- **Atención pública**: Formulario de contacto y presentación de solicitudes con PDF.
- **Mesa de partes digital**: Las partes de un expediente presentan escritos directamente desde el sistema.
- **Seguimiento de expedientes**: Las partes consultan el historial de documentos y notificaciones.
- **Panel administrativo**: Los trabajadores gestionan expedientes, registros, árbitros, sorteos, usuarios, laudos, capacitaciones, docentes y reglamentos.
- **Panel de árbitros**: Los árbitros acceden con token especial para registrar decisiones del tribunal.
- **Auditoría completa**: Todo el sistema registra historial de acciones con usuario, acción, entidad y resultado.

---

## Arquitectura del sistema

```
┌─────────────────────────────────────────────┐
│              Usuario (Navegador)            │
│         Astro JS — HTML estático            │
│  (páginas .astro + scripts JS del cliente)  │
└───────────────────┬─────────────────────────┘
                    │  HTTPS / fetch()
                    ▼
┌─────────────────────────────────────────────┐
│         Google Apps Script (GAS)            │
│   Web App — URL /exec (doPost / doGet)      │
│  Router principal: main.gs                  │
│  20 handlers organizados por pantalla       │
└──────────────┬─────────────┬────────────────┘
               │             │
               ▼             ▼
┌──────────────────┐  ┌──────────────────────┐
│  Google Sheets   │  │    Google Drive       │
│  (Base de datos) │  │  (Almacén de PDFs,   │
│  19 hojas        │  │   imágenes, Word)     │
└──────────────────┘  └──────────────────────┘
```

**Flujo de una petición POST:**
1. El frontend genera un `requestId` único y envía la petición a `/exec`.
2. El backend registra la solicitud en `_api_solicitudes` con estado `EN_PROCESO`.
3. El handler ejecuta la lógica y guarda el resultado con estado `COMPLETADA`.
4. Si la red falla, el frontend puede consultar el estado original con `getRequestStatus`.

---

## Estructura del proyecto

```
web-desarrollo/
├── documentacion/           # Documentación técnica del proyecto
│   ├── base_de_datos        # Diagrama ER PlantUML (18 tablas)
│   ├── clases               # Diagrama de clases PlantUML
│   ├── casos_uso            # Diagrama de casos de uso PlantUML
│   ├── dop_actual.html      # DOP — Diagrama de Operaciones del Proceso
│   ├── dap_actual.html      # DAP — Diagrama de Análisis del Proceso
│   ├── ishikawa.html        # Diagrama de Ishikawa (causa-efecto)
│   └── historias_usuario.json # 27 historias de usuario del sistema
│
├── src/
│   ├── backend/             # Google Apps Script (.gs)
│   │   ├── main.gs          # Router principal + gestión de sesiones API
│   │   ├── configuracion-general.gs    # Config central + cabeceras de hojas
│   │   ├── compartido-autenticacion.gs # Sesiones de trabajadores y partes
│   │   ├── compartido-correos-informativos.gs
│   │   ├── compartido-historial.gs
│   │   ├── compartido-hojas-y-nulls.gs # Helpers CRUD base
│   │   ├── interfaz-*.gs               # 13 handlers por pantalla
│   │   └── LEEME_CONFIGURACION.txt     # Guía de instalación del backend
│   │
│   ├── interfaces/          # Páginas Astro (.astro)
│   │   ├── inicio/          # Página de inicio + contacto
│   │   ├── arbitraje/       # Información de arbitraje
│   │   ├── conciliacion/    # Información de conciliación
│   │   ├── capacitaciones/  # Lista pública de capacitaciones
│   │   ├── laudos/          # Lista pública de laudos
│   │   ├── jprd/            # JPRD información pública
│   │   ├── nosotros/        # Sobre CECARD
│   │   ├── etica/           # Canal de ética
│   │   ├── canal-denuncia/  # Canal de denuncia
│   │   ├── comunicados/     # Comunicados
│   │   ├── transpariencia/  # Transparencia
│   │   ├── sistema/         # Info del sistema
│   │   ├── presentacion-solicitudes/ # Formulario de solicitudes
│   │   ├── mesa-partes/     # Mesa de partes digital
│   │   ├── seguimiento/     # Seguimiento del expediente
│   │   ├── historial-expediente/
│   │   ├── decisiones/      # Decisiones del tribunal (público)
│   │   ├── registros/       # Vista de registros por expediente
│   │   ├── configuracion/   # Login de trabajadores
│   │   ├── panel/           # Panel principal de trabajadores
│   │   ├── control/         # Control general
│   │   ├── control-expedientes/
│   │   ├── control-arbitros/
│   │   ├── control-sorteo/
│   │   ├── control-capacitaciones/
│   │   ├── control-laudos/
│   │   ├── control-decisiones/
│   │   ├── control-docentes/
│   │   ├── control-reglamentos/
│   │   ├── control-usuarios/
│   │   ├── control-contactos/
│   │   └── control-seguridad/
│   │
│   ├── compartido/
│   │   ├── componentes/
│   │   │   ├── sitio/       # Header, Footer, Navigation, FloatingWhatsApp
│   │   │   └── servicios/   # Componentes de servicios
│   │   ├── layouts/         # Layouts Astro
│   │   ├── estilos/         # Estilos compartidos
│   │   └── scripts/         # Scripts JS compartidos del cliente
│   │       ├── backend_config.js  # URL del backend /exec
│   │       ├── backend_api.js     # Cliente API (fetch + retry)
│   │       ├── backend_sistema.js # Funciones del sistema
│   │       └── mecanicas_sitio.js # Mecánicas de UI
│   │
│   └── styles/
│       └── global.css
│
├── public/
│   └── img/                 # Imágenes estáticas
│
├── astro.config.mjs
├── package.json
├── tailwind.config.mjs
└── AGENTS.md                # Reglas para agentes de IA
```

---

## Módulos y funcionalidades

### Atención Pública

| Funcionalidad | Pantalla | Backend |
|---|---|---|
| Formulario Contáctanos | `inicio/` | `interfaz-inicio-contactanos.gs` |
| Presentación de solicitudes con PDF | `presentacion-solicitudes/` | `interfaz-presentacion-solicitudes.gs` |
| Verificación de correo (6 dígitos, 1 min) | `presentacion-solicitudes/` | `interfaz-presentacion-solicitudes.gs` |
| Laudos públicos | `laudos/` | `interfaz-panel-laudos.gs` |
| Capacitaciones públicas | `capacitaciones/` | `interfaz-panel-capacitaciones.gs` |
| Docentes y reglamentos | `nosotros/` y otras | `interfaz-panel-docentes-reglamentos.gs` |

### Mesa de Partes y Seguimiento

| Funcionalidad | Pantalla | Backend |
|---|---|---|
| Login con n°+año+tipo+contraseña del expediente | `mesa-partes/` | `interfaz-mesa-partes.gs` |
| Presentar documento (PDF+Word+anexo) | `mesa-partes/` | `interfaz-mesa-partes.gs` |
| Ver historial del expediente | `seguimiento/` | `interfaz-seguimiento.gs` |
| Ver notificaciones del expediente | `seguimiento/` | `interfaz-seguimiento.gs` |
| Marcar notificación como leída | `seguimiento/` | `interfaz-seguimiento.gs` |

### Panel de Trabajadores

| Funcionalidad | Pantalla | Backend |
|---|---|---|
| Login/logout | `configuracion/` | `interfaz-configuracion-login.gs` |
| Gestión de expedientes | `control-expedientes/` | `interfaz-panel-expedientes.gs` |
| Revisión de registros + notificaciones | `control/` | `interfaz-panel-registros.gs` |
| Gestión de árbitros | `control-arbitros/` | `interfaz-panel-arbitros-y-sorteos.gs` |
| Sorteo de árbitros | `control-sorteo/` | `interfaz-panel-arbitros-y-sorteos.gs` |
| Laudos (CRUD + toggle público) | `control-laudos/` | `interfaz-panel-laudos.gs` |
| Capacitaciones (CRUD + toggle público) | `control-capacitaciones/` | `interfaz-panel-capacitaciones.gs` |
| Docentes (CRUD + toggle publicado) | `control-docentes/` | `interfaz-panel-docentes-reglamentos.gs` |
| Reglamentos (CRUD + toggle publicado) | `control-reglamentos/` | `interfaz-panel-docentes-reglamentos.gs` |
| Usuarios (CRUD + roles) | `control-usuarios/` | `interfaz-panel-usuarios.gs` |
| Contactos internos | `control-contactos/` | `interfaz-panel-contactos.gs` |
| Decisiones del tribunal | `control-decisiones/` | `interfaz-decisiones-tribunal.gs` |
| Seguridad e interruptores | `control-seguridad/` | `interfaz-panel-seguridad.gs` |
| Revisión de solicitudes | `control/` | `interfaz-panel-registros.gs` |
| Historial de auditoría | `control-seguridad/` | `compartido-historial.gs` |

### Panel de Árbitros

| Funcionalidad | Pantalla | Backend |
|---|---|---|
| Login con token especial | `decisiones/` | `interfaz-decisiones-tribunal.gs` |
| Ver expediente y registros asignados | `decisiones/` | `interfaz-decisiones-tribunal.gs` |
| Registrar decisión con archivos | `decisiones/` | `interfaz-decisiones-tribunal.gs` |

---

## Base de datos (Google Sheets)

El sistema usa **Google Sheets como base de datos**. Las cabeceras se buscan **por nombre normalizado**, no por posición, lo que permite añadir columnas sin romper el sistema.

### Hojas del sistema

| Hoja | Propósito |
|---|---|
| `contactanos` | Mensajes del formulario público de contacto |
| `oficinas` | Listado de oficinas disponibles como destinatarios |
| `solicitudes` | Solicitudes con PDF presentadas por el público |
| `expedientes` | Expedientes de arbitraje, conciliación y JPRD |
| `registros` | Documentos presentados por las partes del expediente |
| `notificaciones` | Notificaciones enviadas a las partes |
| `notificacion_archivos` | Archivos adjuntos de notificaciones |
| `decisiones` | Decisiones del tribunal registradas por árbitros |
| `decision_archivos` | Archivos adjuntos de decisiones |
| `usuarios` | Trabajadores del sistema con roles |
| `laudos` | Laudos arbitrales (públicos/privados) |
| `capacitaciones` | Capacitaciones con imagen y PDF |
| `docentes` | Docentes del centro con foto y bio |
| `reglamentos` | Reglamentos con PDF |
| `arbitros` | Nómina de árbitros con especialidades |
| `sorteos` | Registro de sorteos de árbitros realizados |
| `historial` | Auditoría completa de todas las acciones |
| `seguridad` | Interruptores de configuración operativa |
| `_api_solicitudes` | Control de idempotencia de peticiones POST |

> ⚠️ **No borrar** la hoja `_api_solicitudes` mientras haya operaciones pendientes.

---

## Backend (Google Apps Script)

### Configuración central

El archivo [`configuracion-general.gs`](src/backend/configuracion-general.gs) contiene el objeto `CECARD_CONFIG` con:
- `VERSION`: versión del backend
- `SPREADSHEET_ID`: ID del Google Sheet (vacío si el script está vinculado)
- `DRIVE_ROOT_ID`: carpeta raíz de Google Drive para los archivos
- `EMAIL_INFORMES`: correo que recibe avisos informativos
- `SESION_SEGUNDOS`: duración de sesión de trabajadores (21600 = 6 horas)
- `MAX_ARCHIVO_BYTES`: límite de archivos (25 MB)
- `HOJAS`: nombres de todas las hojas
- `CABECERAS`: cabeceras de cada hoja en el orden esperado

### Archivos del backend

| Archivo | Responsabilidad |
|---|---|
| `main.gs` | Router HTTP, gestión de sesiones API, idempotencia POST |
| `configuracion-general.gs` | Configuración global y cabeceras |
| `compartido-autenticacion.gs` | Sesiones de trabajadores (6h) y partes de expedientes |
| `compartido-correos-informativos.gs` | Correos de confirmación e informativos |
| `compartido-historial.gs` | Registro de auditoría del sistema |
| `compartido-hojas-y-nulls.gs` | Helpers CRUD: leer, agregar, actualizar, buscar filas |
| `interfaz-configuracion-login.gs` | Login/logout de trabajadores |
| `interfaz-inicio-contactanos.gs` | Formulario contáctanos + antiSpam |
| `interfaz-presentacion-solicitudes.gs` | Solicitudes públicas con PDF + verificación de correo |
| `interfaz-mesa-partes.gs` | Login de expediente + presentación de documentos |
| `interfaz-seguimiento.gs` | Historial y notificaciones del expediente |
| `interfaz-panel-registros.gs` | Revisión, estados y creación de notificaciones |
| `interfaz-panel-expedientes.gs` | CRUD de expedientes |
| `interfaz-panel-usuarios.gs` | CRUD de usuarios y roles |
| `interfaz-panel-arbitros-y-sorteos.gs` | Nómina de árbitros y sorteos |
| `interfaz-panel-laudos.gs` | CRUD de laudos + toggle público |
| `interfaz-panel-capacitaciones.gs` | CRUD de capacitaciones + toggle público |
| `interfaz-panel-docentes-reglamentos.gs` | CRUD de docentes y reglamentos |
| `interfaz-panel-contactos.gs` | Consulta de mensajes de contacto |
| `interfaz-panel-seguridad.gs` | Interruptores de seguridad e historial |
| `interfaz-decisiones-tribunal.gs` | Panel de árbitros y decisiones del tribunal |

### Scripts del cliente

Ubicados en `src/compartido/scripts/`:

| Script | Responsabilidad |
|---|---|
| `backend_config.js` | Define la URL `/exec` del backend. **Cargar primero.** |
| `backend_api.js` | Cliente HTTP con retry, requestId e idempotencia |
| `backend_sistema.js` | Funciones de sistema: sesión, roles, utilidades |
| `mecanicas_sitio.js` | Mecánicas de UI compartidas entre páginas |

---

## Frontend (Astro JS)

El proyecto usa **Astro JS** en modo estático. Las páginas se generan como HTML estático y el backend se llama desde el cliente con `fetch()`.

### Componentes compartidos (`src/compartido/componentes/sitio/`)

- `Header.astro` — Encabezado con navegación principal
- `Navigation.astro` — Menú de navegación
- `Footer.astro` — Pie de página
- `FloatingWhatsApp.astro` — Botón flotante de WhatsApp

### Estilos

- Se usa **Tailwind CSS** como framework principal.
- El archivo `src/styles/global.css` contiene estilos globales adicionales.

---

## Roles de usuarios

| Rol | Permisos |
|---|---|
| `admin` | Acceso completo: todos los paneles incluyendo usuarios y seguridad |
| `usuario` | Acceso a paneles operativos (expedientes, registros, árbitros, laudos, etc.) sin gestión de usuarios ni seguridad |

La autenticación usa tokens almacenados en **PropertiesService** de Apps Script con respaldo en **CacheService**. Las sesiones duran **6 horas**.

---

## Interruptores de seguridad

Administrados desde `control-seguridad/`. Se almacenan en la hoja `seguridad`.

| Clave | Descripción | Efecto |
|---|---|---|
| `enviarCorreosInformativos` | Activa avisos a `informes@cecard.org` | En cada nueva solicitud o documento de Mesa de Partes |
| `confirmarCorreoSolicitud` | Envía código al solicitante | Confirmación del código de solicitud por correo |
| `verificarCorreoSolicitantes` | Exige verificación de correo | Código de 6 dígitos que vence en 1 minuto |
| `antiSpamContactanos` | Limita envíos del formulario | 1 envío por minuto para mismo correo+teléfono |
| `permitirMarcarNotificacionesLeidas` | Las partes pueden marcar leídas | Activa el botón en la vista de seguimiento |

---

## Configuración y despliegue

### Requisitos

- Cuenta Google con acceso a Apps Script, Google Sheets y Google Drive.
- Node.js instalado (para el proyecto Astro).

### Pasos de instalación del backend

1. Abrir [script.google.com](https://script.google.com) y crear un nuevo proyecto.
2. Copiar **todos los archivos `.gs`** de `src/backend/` al proyecto. El archivo `main.gs` es el único router.
3. Si el script está vinculado al Google Sheet: no se necesita configurar `SPREADSHEET_ID`.
4. Si es independiente: ir a **Configuración del proyecto > Propiedades del script** y crear:
   - `SPREADSHEET_ID` = ID del Google Sheet centralizado
   - `DRIVE_ROOT_ID` = ID de la carpeta raíz en Drive
5. Ejecutar `verificarServicios_` desde el editor de Apps Script para comprobar acceso.
6. Ir a **Implementar > Administrar implementaciones** y **editar** la implementación web existente (para conservar la URL `/exec`).

### Configurar el frontend

1. Instalar dependencias: `npm install`
2. Abrir `src/compartido/scripts/backend_config.js` y poner la URL `/exec` del backend.
3. Desarrollo: `astro dev --background`
4. Build: `astro build`

### Servidor de desarrollo

```bash
# Iniciar en background (recomendado)
astro dev --background

# Ver logs
astro dev logs

# Verificar estado
astro dev status

# Detener
astro dev stop
```

---

## Mantenimiento

### Agregar una nueva hoja (tabla)

1. Añadir el nombre de la hoja en `CECARD_CONFIG.HOJAS` en `configuracion-general.gs`.
2. Añadir las cabeceras en `CECARD_CONFIG.CABECERAS`.
3. Crear un archivo `interfaz-panel-nueva-entidad.gs` con los handlers correspondientes.
4. Registrar los nuevos actions en el router de `main.gs`.
5. Crear la página Astro correspondiente.

### Modificar cabeceras de una hoja existente

Las cabeceras se buscan por nombre, no por posición. Se puede:
- Agregar columnas al final sin afectar el sistema.
- Cambiar el orden de columnas sin afectar el sistema.
- Si se cambia el nombre de una columna, actualizarlo también en `CECARD_CONFIG.CABECERAS`.

### Cambiar la URL del backend

Actualizar únicamente `src/compartido/scripts/backend_config.js`. Todos los demás scripts dependen de este archivo.

### Limpiar solicitudes API antiguas

El backend limpia automáticamente la hoja `_api_solicitudes`. Se puede ejecutar manualmente:
```javascript
limpiarSolicitudesApi_(7) // Borra registros de más de 7 días
```

### Revisar el historial de auditoría

Desde el panel `control-seguridad/` se puede ver el historial completo de todas las acciones del sistema, incluyendo: usuario responsable, interfaz, función ejecutada, entidad afectada y resultado.

### Actualizar el sistema a una nueva versión

1. Actualizar `VERSION` en `CECARD_CONFIG` de `configuracion-general.gs`.
2. Copiar los archivos `.gs` actualizados al proyecto de Apps Script.
3. **Editar** (no crear nueva) la implementación web para conservar la URL `/exec`.
4. Ejecutar `verificarServicios_` para confirmar acceso a Sheets y Drive.

---

## Convenciones de código

### Backend (Apps Script)

- Las funciones privadas terminan en `_`: `sesionTrabajador_()`, `texto_()`.
- Los handlers públicos se registran en el router de `main.gs`.
- Cada handler recibe `data` (objeto del body POST) y valida la sesión al inicio.
- El historial se registra en todos los handlers con `historial_(sesion, interfaz, funcion, accion, entidad, id, detalle, resultado)`.
- Los IDs se generan con `id_('PREFIJO')`, ej: `id_('SOL')` para solicitudes.
- Las fechas se generan con `fechaAhora_()`.
- Los bloqueos de concurrencia usan `conBloqueo_(function() {...})`.

### Frontend (Astro + JS)

- Los scripts del cliente se cargan en este orden: `backend_config.js` → `backend_api.js` → `backend_sistema.js` → scripts de pantalla.
- Las peticiones al backend usan `requestId` único para idempotencia.
- Los tokens de sesión se guardan en `sessionStorage` del navegador.

---

## Documentación disponible

| Archivo | Formato | Descripción |
|---|---|---|
| `documentacion/base_de_datos` | PlantUML | Diagrama ER con las 18 tablas del sistema |
| `documentacion/clases` | PlantUML | Diagrama de clases del dominio y servicios |
| `documentacion/casos_uso` | PlantUML | Diagrama de casos de uso con 5 actores |
| `documentacion/dop_actual.html` | HTML | DOP con 3 procesos operativos |
| `documentacion/dap_actual.html` | HTML | DAP con análisis detallado de 2 procesos |
| `documentacion/ishikawa.html` | HTML (SVG) | Diagrama Ishikawa de causa-efecto del sistema |
| `documentacion/historias_usuario.json` | JSON | 95 historias de usuario reales organizadas en 15 épicas |

---

*Última actualización: 28/09/2026 — CECARD v2.5.0-estabilidad-crud*
