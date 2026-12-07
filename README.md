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

## Cómo levantarlo con Docker Compose (Parte 4, recomendado)

Requisito: Docker Desktop abierto. Solo hay que crear los `.env` desde los `.env.example`
(`TOKEN_INTERNO` debe ser igual en el `.env` de la raíz y en `servicios/multas/.env`):

```bash
cp .env.example .env
cp servicios/multas/.env.example servicios/multas/.env
cp servicios/gateway/.env.example servicios/gateway/.env

docker compose up --build -d                 # db, cache, core, multas y gateway
docker compose exec core npx prisma db seed  # datos de prueba
```

Todo entra por http://localhost:4000 (el único puerto publicado). El core aplica las migraciones al arrancar.

| Servicio | Carpeta | Puerto | Qué es |
|---|---|---|---|
| `gateway` | `servicios/gateway` | 4000 | La única puerta pública |
| `core` | raíz | 4001 | La API (Express + Prisma + Socket.IO) |
| `multas` | `servicios/multas` | 4002 | El microservicio de multas |
| `db` | — | 5432 | PostgreSQL 16 (volumen `datos_pg`) |
| `cache` | — | 6379 | Redis 7 (solo memoria) |

Las portadas viven en el volumen `portadas`: siguen ahí después de recrear el contenedor del core.
`docker compose down` apaga conservando los datos; `docker compose down -v` borra también la base y las portadas.

## Cómo levantarlo sin Docker Compose (desarrollo)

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

3. Los servicios (Parte 3) tienen su propio `package.json` y su `.env`. `TOKEN_INTERNO` debe tener el mismo
   valor en el `.env` de la raíz y en `servicios/multas/.env`:

   ```bash
   cp servicios/multas/.env.example servicios/multas/.env
   cp servicios/gateway/.env.example servicios/gateway/.env
   cd servicios/multas && npm install && cd ../gateway && npm install && cd ../..
   ```

4. Arrancar, cada uno en su terminal:

   | Terminal | Comando | Puerto |
   |---|---|---|
   | core (raíz) | `npm run dev` | 4001 (interno) |
   | multas | `cd servicios/multas && npm run dev` | 4002 (interno) |
   | gateway | `cd servicios/gateway && npm run dev` | **4000** (la única puerta pública) |

   Todo se usa por http://localhost:4000. `GET /salud` muestra el estado de `core` y `multas`.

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
| GET | `/api/reportes/mas-prestados` | Los 3 libros más prestados (caché de 60 s en Redis) |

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

## Reporte con caché (Parte 4)

`GET /api/reportes/mas-prestados` (solo `BIBLIOTECARIO`) devuelve los 3 libros con más préstamos, de cualquier
estado, de mayor a menor y, si empatan, por `libroId` ascendente:

```json
{ "libros": [ { "libroId": 2, "titulo": "El amor en los tiempos del cólera", "prestamos": 2 }, … ], "origen": "postgres" }
```

El resultado se guarda en Redis 60 s (clave `reporte:mas-prestados`); mientras tanto responde `"origen": "cache"`.
Crear un préstamo borra la clave. Si Redis no está, la API sigue funcionando y lee de PostgreSQL.

## Microservicio de multas y gateway (Parte 3)

La biblioteca cobra **1 000 pesos por cada día completo de retraso**.

**`servicios/multas` (puerto 4002).** Guarda las multas en memoria. Todo lo que empieza por `/multas` exige el
header `x-token-interno` con el `TOKEN_INTERNO` del core; sin él, 401.

| Ruta | Qué hace |
|---|---|
| `GET /salud` | 200 `{ "servicio": "multas", "ok": true }` |
| `POST /multas` | `{ prestamoId, socioId, diasRetraso }` enteros positivos (si no, 400) → 201 `{ id, prestamoId, socioId, diasRetraso, monto }` |
| `GET /multas?socioId=` | Las multas registradas, filtradas por socio si viene el parámetro |

**La devolución registra la multa.** Después del commit, el core calcula los días completos entre `fechaLimite` y
`fechaDevolucion`. Si son más de 0, llama a `POST /multas` con un timeout de 3 s. La respuesta (y el evento
`prestamo:devuelto`) trae `multa`:

| Situación | `multa` |
|---|---|
| Devuelto a tiempo | `null` |
| Multa registrada | `{ "id": 1, "diasRetraso": 3, "monto": 3000 }` |
| `multas` caído, lento o con error | `{ "pendiente": true, "diasRetraso": 1 }` |

Si `multas` falla, la devolución no se deshace: responde 200 igual y el core deja el fallo en su log.
El core tiene `GET /salud`: 200 si alcanza la base (`SELECT 1`), 503 si no.

**`servicios/gateway` (puerto 4000).** Reenvía al core `/api`, `/portadas` y `/socket.io` (incluido el `upgrade`
del WebSocket). No reenvía `/multas`: desde afuera, `GET localhost:4000/multas` responde 404. `GET /salud` consulta
el `/salud` del core y el de multas (2 s cada uno): 200 con `{ "gateway": "ok", "servicios": { "core": "ok",
"multas": "ok" } }`, o 503 con `"caido"` en el que no respondió.

`node carrera-biblioteca.mjs` prueba que diez préstamos simultáneos del último ejemplar dejan uno solo aceptado.

`escuchar.mjs` es para el Parcial 2 (Socket.IO): imprime los eventos que recibe un usuario. Necesita
`npm install -D socket.io-client` y el sistema del parcial encendido; las instrucciones están en el enunciado.
