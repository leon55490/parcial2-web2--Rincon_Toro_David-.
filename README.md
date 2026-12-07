# Biblioteca API · base del Parcial 2

API de préstamos de la biblioteca: es la solución del Parcial 1, el punto de partida común del Parcial 2.
Express 5, Prisma 7.10 y PostgreSQL 16.

## Empezar el Parcial 2

1. En GitHub, crea un repositorio **público y vacío** (sin README) llamado `parcial2-web2-<tu-apellido>`.
2. Clona esta base y apúntala a tu repositorio:

   ```bash
   git clone https://github.com/cristianecheverri/parcial-web2-2026-2.git
   cd parcial-web2-2026-2
   git remote set-url origin <URL de tu repositorio>
   git push -u origin main
   ```

   Así tu repositorio arranca con la base como primer commit. Desde ahí, al menos un commit por cada parte.

## Cómo levantarlo

Requisitos: Node 22.18 o superior y Docker Desktop abierto.

1. La base de datos (si ya tienes el contenedor del Parcial 1, basta con `docker start biblioteca-db`):

   ```bash
   docker run --name biblioteca-db -e POSTGRES_USER=biblio -e POSTGRES_PASSWORD=secreto123 -e POSTGRES_DB=biblioteca -p 5433:5432 -d postgres:16
   ```

2. Variables de entorno, dependencias, migraciones y datos de prueba:

   ```bash
   cp .env.example .env
   npm install                 # el postinstall genera el cliente de Prisma
   npx prisma migrate deploy   # aplica la migración "inicial"
   npx prisma db seed          # 4 socios, 5 libros y 3 préstamos (vacía y resiembra cada vez)
   ```

3. Arrancar: `npm run dev` → http://localhost:4000

## Usuarios de prueba (seed)

| Socio | Email | Contraseña | Rol |
|---|---|---|---|
| 1 · Laura Gómez | laura@ucaldas.edu.co | `Socio123!` | SOCIO |
| 2 · Andrés Ríos | andres@ucaldas.edu.co | `Socio123!` | SOCIO |
| 3 · Sofía Marín | sofia@ucaldas.edu.co | `Socio123!` | SOCIO |
| 4 · Marta Ruiz | marta@ucaldas.edu.co | `Biblio123!` | BIBLIOTECARIO |

## Autenticación (Parte 1)

El token es un JWT firmado con `JWT_SECRET` que lleva solo `sub` (id del socio) y `rol`.
Viaja en el header `Authorization: Bearer <token>`.

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/auth/login` | `email`, `password` → 200 `{ token, socio: { id, nombre, email, rol } }`; credenciales malas → 401 |
| POST | `/api/auth/registro` | `nombre`, `email`, `password` (mín. 8) → 201 con el socio, siempre `SOCIO`; email repetido → 409 |

## Política de acceso

Sin token, o con un token inválido o vencido: **401**. Con token válido pero sin el rol pedido: **403**.

| Ruta | Quién puede |
|---|---|
| `GET /api/libros` y `GET /api/libros/:id` | Cualquiera, sin token |
| `POST /api/libros` y `POST /api/libros/:id/portada` | `BIBLIOTECARIO` |
| `POST /api/prestamos` y `GET /api/prestamos/mios` | Cualquier usuario autenticado |
| `PATCH /api/prestamos/:id/devolucion` | `BIBLIOTECARIO` |
| `GET /api/socios/:id/prestamos` | El mismo socio o un `BIBLIOTECARIO` |
| `GET /api/reportes/mas-prestados` | `BIBLIOTECARIO` |

En `GET /api/socios/:id/prestamos`, un `SOCIO` que pide el historial de otro recibe **404 `Socio no encontrado`**, como si no existiera.

## Endpoints

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/libros?buscar=&disponibles=&pagina=&porPagina=` | Catálogo con filtros y paginación |
| GET | `/api/libros/:id` | Un libro |
| POST | `/api/libros` | Registrar un libro (`titulo`, `autor`, `isbn`, `ejemplares`) |
| POST | `/api/prestamos` | Prestar (`libroId`; el socio sale del token) |
| GET | `/api/prestamos/mios` | Mis préstamos, del más reciente al más antiguo, con su libro |
| PATCH | `/api/prestamos/:id/devolucion` | Devolver |
| GET | `/api/socios/:id/prestamos?estado=` | Historial de un socio |
| POST | `/api/libros/:id/portada` | Subir la portada (`multipart/form-data`, campo `portada`; JPG, PNG o WebP, máx. 1 MB) |
| GET | `/portadas/<archivo>` | La imagen de la portada (archivo estático) |

## Archivos y tiempo real (Parte 2)

**Portadas.** Multer guarda la imagen en `uploads/portadas` con un nombre aleatorio (UUID + extensión original) y
en la base queda solo la ruta pública `/portadas/<archivo>`. Tipo no permitido → 415, más de 1 MB → 413,
sin archivo → 400, libro inexistente → 404 (y el archivo subido se borra).

**Socket.IO** comparte el servidor HTTP de la API. El cliente se conecta con el mismo JWT en `auth: { token }`;
sin token o con uno inválido, el handshake se rechaza. Las salas salen del token: todos entran a `socio:<id>` y
los `BIBLIOTECARIO`, además, a `bibliotecarios`. Los eventos se emiten después del commit:

| Cuándo | Evento | A quién | Datos |
|---|---|---|---|
| Se crea un préstamo | `prestamo:nuevo` | Sala `bibliotecarios` | `{ id, socioId, libroId, fechaLimite }` |
| Se registra una devolución | `prestamo:devuelto` | Sala `socio:<id>` del dueño | `{ id, libroId, multa }` |

Para probarlo: `node escuchar.mjs marta@ucaldas.edu.co Biblio123!` en una terminal y
`node escuchar.mjs sofia@ucaldas.edu.co Socio123!` en otra.

`node carrera-biblioteca.mjs` prueba que diez préstamos simultáneos del último ejemplar dejan uno solo aceptado.

`escuchar.mjs` es para el Parcial 2 (Socket.IO): imprime los eventos que recibe un usuario. Necesita
`npm install -D socket.io-client` y el sistema del parcial encendido; las instrucciones están en el enunciado.
