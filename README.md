# Portafolio · Backend

Este es mi portafolio: el lugar donde va a estar toda mi identidad digital. Acá reúno quién soy, mis proyectos, mi experiencia, mis estudios, mis pasatiempos y lo que voy escribiendo, todo en un solo sitio y administrado por mí.

Este repositorio es la **lógica**: la API que guarda el contenido y se lo entrega al front. El **front** lo estoy construyendo ahora en [PORTAFOLIO-FRONT-V1](https://github.com/SHRicard/PORTAFOLIO-FRONT-V1).

## Qué contiene el portafolio

| Sección | Qué muestra | Servicio |
|---|---|---|
| Sobre mí | Nombre, rol, bio, ubicación, disponibilidad, foto y CV | Perfil |
| Habilidades e idiomas | Habilidades por categoría (front, back, mobile, base de datos, diseño, herramientas) e idiomas con su nivel | Perfil |
| Pasatiempos y datos curiosos | Lo que hago en mi tiempo libre y datos personales o profesionales sobre mí | Perfil (`datosCuriosos`) |
| Proyectos | Rol, tecnologías, repositorios, galería (la primera imagen es la portada) y documentos de cada proyecto, con destacados y orden propio | Proyectos |
| Experiencia | Mis trabajos, del más reciente al más viejo | Experiencia |
| Estudios | Mi formación, del más reciente al más viejo | Estudios |
| Blog | Publicaciones con fotos y archivos adjuntos | Blog |
| Contacto | Correo, teléfono/WhatsApp, redes (GitHub, LinkedIn y las que sume), mensaje, temas a los que estoy abierto, tiempo de respuesta, horario y link para agendar | Perfil (`contacto`) |
| Diseño | Qué vista ven todos los visitantes (por ejemplo «mi.universo», «mi.casa» o «mi.vida»): los datos son los mismos, cambia cómo se muestran | Perfil (`vista`, con la id de la vista) |

## Cómo funciona

Hay un solo contenido y dos formas de usarlo:

| Quién | Qué hace | Acceso |
|---|---|---|
| Visitantes | Ven el portafolio con el diseño que elegí (`vista` del perfil). Todos los diseños leen los mismos datos | Público, solo lectura |
| Yo | Cargo y edito todo desde un panel de administración: contenido, imágenes, PDF, links de APK, orden de los proyectos y el diseño que se muestra | Token de la cuenta de `ADMIN_CORREO` |

Lo que no está publicado, como borradores, elementos ocultos o archivos pendientes, no llega a la vista pública.

## Tecnologías

### Backend (este repositorio)

| Tecnología | Para qué la uso |
|---|---|
| Node.js 20+ y TypeScript 7 | Entorno de ejecución y lenguaje |
| Express 5 | Servidor y API REST |
| MongoDB y Mongoose 9 | Base de datos y modelos |
| Zod 4 | Validación de lo que entra por la API y de las variables de entorno |
| JSON Web Tokens y bcryptjs | Sesión y contraseñas |
| helmet, cors y express-rate-limit | Cabeceras de seguridad, orígenes permitidos y límite de intentos |
| Cloudinary | Imágenes y PDF (hasta 10 MB) |
| dotenv y tsx | Variables de entorno y desarrollo con recarga |

Cloudinary se usa sin SDK: el backend firma las subidas con `node:crypto` y el panel sube directo. Los APK y los PDF de más de 10 MB se alojan afuera (por ejemplo en GitHub) y se guarda su link.

### Frontend (en desarrollo)

| Tecnología | Para qué la uso |
|---|---|
| React 19 y TypeScript 7 | Interfaz y lenguaje |
| Vite 8 | Servidor de desarrollo y compilación |
| Tailwind CSS 4 | Estilos |
| Redux Toolkit 2 (RTK Query) | Estado y llamadas a la API |
| React Router 8 | Navegación |
| React Hook Form 7 y Zod 4 | Formularios y validación |
| lucide-react | Íconos |
| Vitest 5 | Tests |

## Puesta en marcha

Requisitos: Node.js 20 o superior y una base MongoDB, local o en Atlas.

La forma rápida es `run.sh`: instala las dependencias si faltan, crea `.env` desde `.env.example` (con un `JWT_SECRET` propio) si no existe, avisa si el MongoDB local no está corriendo y levanta la API.

```bash
./run.sh          # desarrollo, con recarga (npm run dev)
./run.sh start    # compila a dist/ y corre lo compilado (npm run build && npm start)
```

A mano:

```bash
npm install
cp .env.example .env      # completar MONGODB_URI, JWT_SECRET y ADMIN_CORREO (Cloudinary para subir archivos)
npm run dev               # http://localhost:4000/api
```

Generar un `JWT_SECRET` seguro:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Scripts: `dev` (desarrollo) · `build` (compila a `dist/`) · `start` (corre lo compilado) · `typecheck` · `seed:portafolio` (carga `seed/portafolio.json` en la base) · `seed:blog` (carga `seed/blog.json`) · `migrar:contacto` (pasa `correoContacto` y `redes` del perfil al bloque `contacto`, una sola vez por base; acepta `-- --simular`) · `migrar:proyectos` (saca `enlaces` y `portada` de los proyectos: `repositorios` sube al proyecto y la portada pasa a ser la primera imagen de `galeria`; guarda un respaldo en `seed/respaldos/` y acepta `-- --simular`).

### Cargar el contenido

```bash
npm run seed:portafolio -- --simular   # muestra qué haría, sin escribir nada
npm run seed:portafolio                # carga: crea lo que falta y actualiza lo que cambió
```

Se puede correr varias veces sin duplicar, nunca borra nada y no toca `users` ni `logs`. **El JSON manda**: si lo corrés después de editar desde el panel, pisa esos cambios (incluidas las URLs de las imágenes).

`seed/` guarda mis datos personales y no se sube al repositorio. Sin `seed/portafolio.json` el comando termina con error.

El blog se carga aparte, para no pisar el resto del portafolio. `seed/blog.json` tiene 15 entradas de demostración (fotos de Unsplash) para diseñar la vista:

```bash
npm run seed:blog -- --simular   # muestra qué haría, sin escribir nada
npm run seed:blog                # crea o actualiza por slug, con la fecha de publicación del JSON
npm run seed:blog -- --borrar    # borra solo las entradas cuyo slug está en el JSON
```

## Servicios

> Las reglas del proyecto ([`CLAUDE.md`](./CLAUDE.md)) y la documentación de cada servicio (`docs/`) son locales y no se suben al repositorio: estos enlaces solo abren en mi copia.

| Servicio | Módulo | Rutas base | Documentación |
|---|---|---|---|
| Login (registro, login y perfil) | `src/modules/users` | `/api/users` | [docs/LOGIN.md](./docs/LOGIN.md) |
| Preferencias (apariencia del front) | `src/modules/users` | `/api/users/me/preferences` · `/api/users/preferences/options` | [docs/PREFERENCES.md](./docs/PREFERENCES.md) |
| Logs (auditoría de cada petición) | `src/modules/logs` | — (solo registra, sin endpoints todavía) | [docs/LOGS.md](./docs/LOGS.md) |
| Perfil (datos públicos del portafolio, documento único) | `src/modules/perfil` | `/api/perfil` | [docs/PERFIL.md](./docs/PERFIL.md) |
| Proyectos (con estados, orden y vista pública) | `src/modules/proyectos` | `/api/proyectos` | [docs/PROYECTOS.md](./docs/PROYECTOS.md) |
| Experiencia (trabajos, con opción de ocultar) | `src/modules/experiencia` | `/api/experiencia` | [docs/EXPERIENCIA.md](./docs/EXPERIENCIA.md) |
| Estudios (formación, con opción de ocultar) | `src/modules/estudios` | `/api/estudios` | [docs/ESTUDIOS.md](./docs/ESTUDIOS.md) |
| Archivos (subida firmada a Cloudinary y biblioteca) | `src/modules/archivos` | `/api/archivos` | [docs/ARCHIVOS.md](./docs/ARCHIVOS.md) |
| Blog (publicaciones con fotos y archivos adjuntos) | `src/modules/blog` | `/api/blog` | [docs/BLOG.md](./docs/BLOG.md) |

> Cada servicio nuevo se agrega a esta tabla junto con su documento `docs/<SERVICIO>.md`.
> Guía general del portafolio para el front (qué consume cada mini-portafolio y qué usa el panel): [docs/PORTAFOLIO.md](./docs/PORTAFOLIO.md).
> Implementación mínima de la lectura pública en React, todo como texto y sin estilos: [docs/IMPLEMENTACION_ME.md](./docs/IMPLEMENTACION_ME.md).
> Cómo hace el front para mostrar a todos los visitantes el diseño elegido en el panel (`perfil.vista`), y cómo cada portafolio tiene su propio tema sin compartirlo: [docs/IMPLEMENTACION_VISTA.md](./docs/IMPLEMENTACION_VISTA.md).
> Qué cambiar en el front por los proyectos más simples (`repositorios` directo, la portada es `galeria[0]`, sin `enlaces`): [docs/IMPLEMENTACION_PROYECTOS.md](./docs/IMPLEMENTACION_PROYECTOS.md).
> Botón «Eliminar foto» en el formulario de proyectos (la saca del proyecto y la borra de Cloudinary): [docs/IMPLEMENTACION_ELIMINAR_FOTO.md](./docs/IMPLEMENTACION_ELIMINAR_FOTO.md).
> Subir archivos como los espera el servicio (solo imágenes y PDF a Cloudinary, sin S3 ni APK): [docs/IMPLEMENTACION_SUBIR_ARCHIVOS.md](./docs/IMPLEMENTACION_SUBIR_ARCHIVOS.md).
> Opciones de preferencias (fuentes, tipos de card, grupos nuevos): se editan **solo** en `src/modules/users/preferences.options.ts`.

## Endpoints (resumen)

Base: `http://localhost:4000/api`

| Método | Ruta | Auth | Servicio | Descripción |
|---|---|---|---|---|
| GET | `/health` | no | núcleo | Estado del servidor |
| POST | `/users/register` | no | Login | Crea cuenta y devuelve token |
| POST | `/users/login` | no | Login | Inicia sesión (token + usuario) |
| GET | `/users/me` | Bearer | Login | Perfil del usuario logueado (incluye preferencias) |
| PUT | `/users/me` | Bearer | Login | Actualiza el perfil (parcial) |
| GET | `/users/me/preferences` | Bearer | Preferencias | Mis preferencias completas |
| PUT | `/users/me/preferences` | Bearer | Preferencias | Actualiza preferencias (parcial, sin pisar lo no enviado) |
| POST | `/users/me/preferences/reset` | Bearer | Preferencias | Vuelve a los valores por defecto |
| GET | `/users/preferences/options` | Bearer | Preferencias | Opciones disponibles para armar el panel |
| GET | `/perfil` | no | Perfil | Perfil público (sin foto ni CV pendientes) |
| GET | `/perfil/admin` | Admin | Perfil | Perfil tal cual está guardado |
| PUT | `/perfil` | Admin | Perfil | Crea o reemplaza el perfil completo |
| PATCH | `/perfil` | Admin | Perfil | Actualiza campos sueltos del perfil |
| GET | `/proyectos` | no | Proyectos | Proyectos publicados, en orden (`?destacado=`, paginado) |
| GET | `/proyectos/:slug` | no | Proyectos | Un proyecto publicado |
| GET | `/proyectos/admin` | Admin | Proyectos | Todos los proyectos, cualquier estado (`?estado=`) |
| GET | `/proyectos/admin/:id` | Admin | Proyectos | Un proyecto, cualquier estado |
| POST | `/proyectos` | Admin | Proyectos | Crea un proyecto (slug y orden automáticos) |
| PUT | `/proyectos/orden` | Admin | Proyectos | Reordena todos los proyectos (drag & drop) |
| PATCH | `/proyectos/:id` | Admin | Proyectos | Actualiza un proyecto |
| DELETE | `/proyectos/:id` | Admin | Proyectos | Borra un proyecto |
| DELETE | `/proyectos/:id/galeria` | Admin | Proyectos | Elimina una foto de la galería y la borra de Cloudinary (body `{ url }`) |
| GET | `/experiencia` | no | Experiencia | Trabajos publicados, del más reciente al más viejo |
| GET | `/experiencia/admin` | Admin | Experiencia | Todos los trabajos (`?publicado=`) |
| POST | `/experiencia` | Admin | Experiencia | Crea un trabajo |
| PATCH | `/experiencia/:id` | Admin | Experiencia | Actualiza un trabajo |
| DELETE | `/experiencia/:id` | Admin | Experiencia | Borra un trabajo |
| GET | `/estudios` | no | Estudios | Estudios publicados, del más reciente al más viejo |
| GET | `/estudios/admin` | Admin | Estudios | Todos los estudios (`?publicado=`) |
| POST | `/estudios` | Admin | Estudios | Crea un estudio |
| PATCH | `/estudios/:id` | Admin | Estudios | Actualiza un estudio |
| DELETE | `/estudios/:id` | Admin | Estudios | Borra un estudio |
| POST | `/archivos/firma` | Admin | Archivos | Firma una subida directa a Cloudinary (imágenes y PDF) |
| POST | `/archivos` | Admin | Archivos | Registra en la biblioteca un archivo ya subido |
| GET | `/archivos` | Admin | Archivos | Biblioteca de archivos (`?tipo=`, paginado) |
| DELETE | `/archivos/:id` | Admin | Archivos | Borra el archivo de Cloudinary y de la biblioteca |
| GET | `/blog` | no | Blog | Entradas publicadas, de la más nueva a la más vieja (paginado) |
| GET | `/blog/:slug` | no | Blog | Una entrada publicada, con su contenido |
| GET | `/blog/admin` | Admin | Blog | Todas las entradas, cualquier estado (`?estado=`) |
| GET | `/blog/admin/:id` | Admin | Blog | Una entrada, cualquier estado |
| POST | `/blog` | Admin | Blog | Crea una entrada (slug automático) |
| PATCH | `/blog/:id` | Admin | Blog | Actualiza una entrada |
| DELETE | `/blog/:id` | Admin | Blog | Borra una entrada |

> **Admin** = `Authorization: Bearer <token>` de un usuario cuyo correo sea `ADMIN_CORREO`. Cualquier otro usuario recibe `403`.
> Todas las peticiones a `/api` (salvo `/health`) quedan registradas en la colección `logs` y muestran una línea en la consola, con su resultado y el motivo si fallaron. Ver [docs/LOGS.md](./docs/LOGS.md).

Ejemplo con curl (cambiar solo el color primario y las columnas de las cards):

```bash
curl -X PUT http://localhost:4000/api/users/me/preferences \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "tema": { "colorPrimario": "#ff0000" }, "cards": { "columnas": 2 } }'
# -> { "ok": true, "data": { "preferencias": { ...todas, con esos dos campos cambiados } } }
```

## Estructura

```
├── CLAUDE.md             reglas y arquitectura del proyecto (local, no se sube)
├── MANUAL/               manuales de usuario de los proyectos (local, no se sube)
├── .claude/skills/       new-service, security-review y docs-sync (local, no se sube)
├── docs/                 un .md por servicio + _TEMPLATE.md (local, no se sube)
├── seed/                 contenido inicial del portafolio (local, no se sube)
├── run.sh                levanta la API (./run.sh o ./run.sh start)
└── src/
    ├── config/           env.ts (variables validadas) y database.ts
    ├── middlewares/      auth, validate, errorHandler, logConsola
    ├── modules/          un módulo por servicio (model, schema, service, controller, routes)
    │                     users/admin.middleware.ts: soloAdmin (edición del portafolio)
    ├── routes/index.ts   registro de módulos
    ├── scripts/          seed-portafolio.ts y seed-blog.ts (cargan el contenido en la base), migrar-contacto.ts
    ├── utils/            AppError, jwt, validaciones (fechas, URLs, ids y paginación compartidas)
    ├── app.ts            configuración de Express
    └── server.ts         arranque
```

## Variables de entorno

| Variable | Descripción | Por defecto |
|---|---|---|
| `NODE_ENV` | `development`, `production` o `test` | `development` |
| `PORT` | Puerto del servidor | `4000` |
| `MONGODB_URI` | Cadena de conexión a MongoDB | obligatoria |
| `JWT_SECRET` | Clave para firmar tokens (mín. 32 caracteres, no puede ser el valor de ejemplo) | obligatoria |
| `JWT_EXPIRES_IN` | Vencimiento del token | `7d` |
| `CORS_ORIGIN` | URLs del front permitidas, separadas por coma | `http://localhost:5173` |
| `ALLOW_REGISTRATION` | `true`/`false`: abrir o cerrar el registro | `true` |
| `LOG_RETENTION_DAYS` | Días que se guardan los logs de auditoría antes de borrarse solos | `90` |
| `ADMIN_CORREO` | Correo del único usuario que puede editar el portafolio | obligatoria |
| `CLOUDINARY_CLOUD_NAME` | Cloud name de Cloudinary (subida de imágenes y PDF) | vacía → firmar, registrar y borrar archivos responden `503` |
| `CLOUDINARY_API_KEY` | API key de Cloudinary | vacía → `503` |
| `CLOUDINARY_API_SECRET` | API secret de Cloudinary (nunca sale del servidor) | vacía → `503` |
| `CLOUDINARY_CARPETA` | Carpeta base en Cloudinary | `portafolio` |

## Convenciones

- Éxito: `{ "ok": true, "data": ... }` · Error: `{ "ok": false, "message": "...", "details": ... }`
- Rutas privadas: header `Authorization: Bearer <token>`
- Todo el body se valida con Zod antes de llegar al controller

## Seguridad incluida

- Contraseñas con bcrypt, nunca se devuelven
- JWT con vencimiento · límite de intentos en login y registro
- `helmet` y CORS restringido a los orígenes configurados
- `ALLOW_REGISTRATION=false` cierra el registro (útil para un panel privado)
- Edición del portafolio solo para `ADMIN_CORREO` (`soloAdmin`): aunque alguien se registre, recibe `403`
- Vista pública filtrada: solo proyectos y entradas del blog en estado `publicado`, experiencia y estudios con `publicado: true`, y sin imágenes ni links pendientes (URL en `null`)
- Archivos: subida firmada a Cloudinary (el API secret nunca sale del servidor), solo JPG, PNG, WebP y PDF (nunca SVG ni HTML)
- Auditoría: cada petición queda registrada (nunca contraseñas; del body solo los valores que cada ruta declara, ver [docs/LOGS.md](./docs/LOGS.md)) y se borra sola a los `LOG_RETENTION_DAYS` días

## Producción

- `NODE_ENV=production`, `JWT_SECRET` largo y único, `CORS_ORIGIN` con el dominio real del front
- `npm run build && npm start`
- Detrás de un proxy (Render, Railway, etc.), agregar `app.set("trust proxy", 1)` en `src/app.ts` para que el límite de intentos y los logs vean la IP real
