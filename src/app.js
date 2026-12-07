// src/app.js — configura Express (sin arrancarlo)
import express from 'express';
import morgan from 'morgan';
import librosRouter from './routes/libros.routes.js';
import prestamosRouter from './routes/prestamos.routes.js';
import sociosRouter from './routes/socios.routes.js';
import authRouter from './routes/auth.routes.js';
import reportesRouter from './routes/reportes.routes.js';
import { manejadorErrores } from './middlewares/errores.js';
import { noEncontrado } from './errores.js';
import { prisma } from './db.js';

const app = express();

app.use(morgan('dev'));
app.use(express.json());
// Parte 2: las portadas se sirven como archivos estáticos → GET /portadas/<archivo>
app.use('/portadas', express.static('uploads/portadas'));

// Parte 3: salud del core. 200 si alcanza la base, 503 si no (lo consulta el gateway)
app.get('/salud', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ servicio: 'core', ok: true });
  } catch {
    res.status(503).json({ servicio: 'core', ok: false });
  }
});

app.get('/', (req, res) => res.json({ nombre: 'Biblioteca API', version: '1.0' }));
app.use('/api/auth', authRouter);
app.use('/api/libros', librosRouter);
app.use('/api/prestamos', prestamosRouter);
app.use('/api/socios', sociosRouter);
app.use('/api/reportes', reportesRouter);

// 404 para todo lo demás, en JSON (va después de las rutas)
app.use((req, res, next) => next(noEncontrado('Ruta no encontrada')));
app.use(manejadorErrores); // siempre al final

export default app;
