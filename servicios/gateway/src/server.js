// servicios/gateway/src/server.js — API Gateway (puerto 4000: la única puerta pública)
// Reenvía al core lo público. /multas NO aparece aquí: lo que el gateway no reenvía, desde afuera no existe.
import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';
import { createProxyMiddleware } from 'http-proxy-middleware';

const CORE = process.env.CORE_URL ?? 'http://localhost:4001';
const MULTAS = process.env.MULTAS_URL ?? 'http://localhost:4002';

const app = express();
app.use(morgan('dev'));

// OJO: aquí NO va express.json(). El proxy reenvía el cuerpo tal cual llega;
// si el gateway lo leyera antes, al core le llegaría una petición sin cuerpo
const haciaCore = createProxyMiddleware({
  target: CORE,
  changeOrigin: true,
  pathFilter: ['/api', '/portadas', '/socket.io'],
});
app.use(haciaCore);

// La salud del sistema: pregunta a cada servicio, con 2 segundos de paciencia
async function consultarSalud(url) {
  const r = await fetch(`${url}/salud`, { signal: AbortSignal.timeout(2000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

app.get('/salud', async (req, res) => {
  const [core, multas] = await Promise.allSettled([consultarSalud(CORE), consultarSalud(MULTAS)]);
  const servicios = {
    core: core.status === 'fulfilled' ? 'ok' : 'caido',
    multas: multas.status === 'fulfilled' ? 'ok' : 'caido',
  };
  const todosOk = Object.values(servicios).every((s) => s === 'ok');
  res.status(todosOk ? 200 : 503).json({ gateway: 'ok', servicios });
});

app.get('/', (req, res) => res.json({ gateway: 'Biblioteca', reenvia_a: CORE }));
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada en el gateway' }));

const PUERTO = process.env.PORT ?? 4000;
const servidor = app.listen(PUERTO, (error) => {
  if (error) throw error; // Express 5: si el puerto está ocupado, el error llega aquí
  console.log(`Gateway en http://localhost:${PUERTO} → core en ${CORE}`);
});
// El "upgrade" a WebSocket no pasa por Express: hay que entregárselo al proxy a mano
servidor.on('upgrade', haciaCore.upgrade);
