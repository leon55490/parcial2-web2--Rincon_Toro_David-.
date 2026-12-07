# Biblioteca API · Parcial 2

API de préstamos de la biblioteca con autenticación por roles, portadas, avisos en tiempo real, un
microservicio de multas detrás de un gateway, caché en Redis y todo el sistema en Docker Compose.

Express 5, Prisma 7.10, PostgreSQL 16, Socket.IO, Redis 7 y Docker Compose.

| Servicio | Carpeta | Puerto | Qué es |
|---|---|---|---|
| `gateway` | `servicios/gateway` | 4000 | La única puerta pública |
| `core` | raíz | 4001 | La API (Express + Prisma + Socket.IO) |
| `multas` | `servicios/multas` | 4002 | El microservicio de multas |
| `db` | — | 5432 | PostgreSQL 16 |
| `cache` | — | 6379 | Redis 7 |

## Cómo levantarlo

Hay dos formas. La **A** es la recomendada: solo necesita Docker. Los comandos funcionan igual en PowerShell,
Git Bash, Linux y macOS.

### A · Con Docker Compose (recomendado)

Requisitos: [Git](https://git-scm.com/) y [Docker Desktop](https://www.docker.com/products/docker-desktop/)
**abierto**. No hace falta instalar Node, PostgreSQL ni Redis.

```bash
git clone <URL de este repositorio>
cd <carpeta del repositorio>

cp .env.example .env
cp servicios/multas/.env.example servicios/multas/.env
cp servicios/gateway/.env.example servicios/gateway/.env

docker compose up --build -d                 # db, cache, core, multas y gateway (la 1.ª vez tarda 1–2 min)
docker compose exec core npx prisma db seed  # datos de prueba
```

Listo: todo entra por http://localhost:4000. Para comprobarlo, abre http://localhost:4000/salud: debe responder
`{"gateway":"ok","servicios":{"core":"ok","multas":"ok"}}`.

- El core espera a que la base esté sana y aplica las migraciones al arrancar.
- Solo el gateway publica un puerto (4000). La base, Redis, el core y multas solo existen dentro de la red.
- Las portadas viven en el volumen `portadas` y la base en `datos_pg`: sobreviven a recrear los contenedores.

| Para… | Comando |
|---|---|
| Ver el estado | `docker compose ps` |
| Ver los logs del core | `docker compose logs -f core` |
| Volver a sembrar la base | `docker compose exec core npx prisma db seed` |
| Apagar conservando los datos | `docker compose down` |
| Apagar y borrar base y portadas | `docker compose down -v` |
| Aplicar cambios después de un `git pull` | `docker compose up --build -d` |

### B · Sin Docker Compose (desarrollo con `nodemon`)

Requisitos: Node 22.18 o superior y Docker Desktop abierto (solo para PostgreSQL). Si Compose estaba encendido,
apágalo antes con `docker compose down` para liberar el puerto 4000.

1. La base en Docker, en el puerto 5433 (si ya existe el contenedor, basta con `docker start biblioteca-db`):

   ```bash
   docker run --name biblioteca-db -e POSTGRES_USER=biblio -e POSTGRES_PASSWORD=secreto123 -e POSTGRES_DB=biblioteca -p 5433:5432 -d postgres:16
   ```

   Redis es opcional: sin él la API funciona igual y el reporte se lee de PostgreSQL. Para tenerlo:
   `docker run --name biblioteca-redis -p 6379:6379 -d redis:7-alpine`.

2. Variables de entorno, dependencias, migraciones y datos de prueba:

   ```bash
   cp .env.example .env
   cp servicios/multas/.env.example servicios/multas/.env
   cp servicios/gateway/.env.example servicios/gateway/.env

   npm install                                # el postinstall genera el cliente de Prisma
   npm install --prefix servicios/multas
   npm install --prefix servicios/gateway

   npx prisma migrate deploy                  # aplica las migraciones
   npx prisma db seed                         # vacía y resiembra cada vez
   ```

3. Arrancar, cada uno en su propia terminal (desde la raíz del repositorio):

   | Terminal | Comando | Puerto |
   |---|---|---|
   | core | `npm run dev` | 4001 |
   | multas | `npm run dev --prefix servicios/multas` | 4002 |
   | gateway | `npm run dev --prefix servicios/gateway` | **4000** |

   Todo se usa por http://localhost:4000, igual que con Compose.

### Variables de entorno

Hay un `.env.example` completo por carpeta. Los valores de ejemplo funcionan tal cual; para algo real, cambia
los secretos. **`TOKEN_INTERNO` debe ser el mismo** en el `.env` de la raíz y en `servicios/multas/.env`.

| Archivo | Variables |
|---|---|
| `.env.example` (core) | `DATABASE_URL`, `PORT`, `JWT_SECRET`, `JWT_EXPIRA`, `MULTAS_URL`, `TOKEN_INTERNO`, `REDIS_URL` y `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` (las usa Compose para la base) |
| `servicios/multas/.env.example` | `PORT`, `TOKEN_INTERNO` |
| `servicios/gateway/.env.example` | `PORT`, `CORE_URL`, `MULTAS_URL` |

Las URL del `.env` apuntan a `localhost` (forma B). Dentro de Compose, `docker-compose.yml` las reemplaza por el
nombre de cada servicio (`db:5432`, `cache:6379`, `multas:4002`, `core:4001`).

## Usuarios de prueba (seed)

| Socio | Email | Contraseña | Rol |
|---|---|---|---|
| 1 · Laura Gómez | laura@ucaldas.edu.co | `Socio123!` | SOCIO |
| 2 · Andrés Ríos | andres@ucaldas.edu.co | `Socio123!` | SOCIO |
| 3 · Sofía Marín | sofia@ucaldas.edu.co | `Socio123!` | SOCIO |
| 4 · Marta Ruiz | marta@ucaldas.edu.co | `Biblio123!` | BIBLIOTECARIO |

Sofía tiene tres préstamos activos (libros 2, 3 y 4): dos están vencidos (hace 3 días y hace 1 día).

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
| GET | `/salud` | Estado del sistema (gateway): `core` y `multas` |
| POST | `/api/auth/login` · `/api/auth/registro` | Iniciar sesión · crear una cuenta |
| GET | `/api/libros?buscar=&disponibles=&pagina=&porPagina=` | Catálogo con filtros y paginación |
| GET | `/api/libros/:id` | Un libro |
| POST | `/api/libros` | Registrar un libro (`titulo`, `autor`, `isbn`, `ejemplares`) |
| POST | `/api/libros/:id/portada` | Subir la portada (`multipart/form-data`, campo `portada`; JPG, PNG o WebP, máx. 1 MB) |
| GET | `/portadas/<archivo>` | La imagen de la portada (archivo estático) |
| POST | `/api/prestamos` | Prestar (`libroId`; el socio sale del token) |
| GET | `/api/prestamos/mios` | Mis préstamos, del más reciente al más antiguo, con su libro |
| PATCH | `/api/prestamos/:id/devolucion` | Devolver (incluye la `multa`) |
| GET | `/api/socios/:id/prestamos?estado=` | Historial de un socio |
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

## Docker y reporte con caché (Parte 4)

`docker-compose.yml` levanta los cinco servicios (ver [Cómo levantarlo](#cómo-levantarlo)). Cada pieza tiene su
`Dockerfile` y su `.dockerignore`; las dependencias se copian antes que el código y ningún `.env` entra a una imagen.

`GET /api/reportes/mas-prestados` (solo `BIBLIOTECARIO`) devuelve los 3 libros con más préstamos, de cualquier
estado, de mayor a menor y, si empatan, por `libroId` ascendente:

```json
{ "libros": [ { "libroId": 2, "titulo": "El amor en los tiempos del cólera", "prestamos": 2 }, … ], "origen": "postgres" }
```

El resultado se guarda en Redis 60 s (clave `reporte:mas-prestados`); mientras tanto responde `"origen": "cache"`.
Crear un préstamo borra la clave. Si Redis no está, la API sigue funcionando y lee de PostgreSQL.

## Scripts de prueba

Con el sistema encendido y la base recién sembrada (las dependencias de desarrollo ya incluyen `socket.io-client`):

| Script | Qué prueba |
|---|---|
| `node carrera-biblioteca.mjs` | Diez préstamos simultáneos del último ejemplar del libro 5: uno solo aceptado |
| `node escuchar.mjs marta@ucaldas.edu.co Biblio123!` | Imprime los eventos de tiempo real que recibe Marta (`prestamo:nuevo`) |
| `node escuchar.mjs sofia@ucaldas.edu.co Socio123!` | Imprime los de Sofía (`prestamo:devuelto` con su `multa`) |
| `node escuchar.mjs --token basura` | La conexión se rechaza en el handshake |

Con la forma A, los scripts necesitan `npm install` en la raíz para tener `socket.io-client`.
