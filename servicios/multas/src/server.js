// servicios/multas/src/server.js — microservicio de multas (puerto 4002)
// Solo le habla el core. Las multas viven en un arreglo en memoria: se pierden al reiniciar.
import 'dotenv/config';
import express from 'express';

const VALOR_DIA = 1000; // 1 000 pesos por cada día completo de retraso

const app = express();
app.use(express.json());

// ¿Estás vivo? Sin token: lo consulta el gateway
app.get('/salud', (req, res) => res.json({ servicio: 'multas', ok: true }));

// Seguridad entre servicios: todo lo que empieza por /multas exige el secreto compartido
app.use('/multas', (req, res, next) => {
  const token = req.headers['x-token-interno'];
  if (!process.env.TOKEN_INTERNO || token !== process.env.TOKEN_INTERNO) {
    return res.status(401).json({ error: 'Servicio no autorizado' });
  }
  next();
});

const multas = [];
let siguienteId = 1;
const esEnteroPositivo = (n) => Number.isInteger(n) && n > 0;

app.post('/multas', (req, res) => {
  const { prestamoId, socioId, diasRetraso } = req.body ?? {};
  if (![prestamoId, socioId, diasRetraso].every(esEnteroPositivo)) {
    return res
      .status(400)
      .json({ error: 'prestamoId, socioId y diasRetraso deben ser enteros positivos' });
  }

  const multa = {
    id: siguienteId++,
    prestamoId,
    socioId,
    diasRetraso,
    monto: diasRetraso * VALOR_DIA,
  };
  multas.push(multa);
  console.log(`💸 Multa ${multa.id}: socio ${socioId}, préstamo ${prestamoId}, ${diasRetraso} días → $${multa.monto}`);
  res.status(201).json(multa);
});

// GET /multas?socioId=3 → filtradas por socio; sin el parámetro, todas
app.get('/multas', (req, res) => {
  const { socioId } = req.query;
  res.json(socioId === undefined ? multas : multas.filter((m) => m.socioId === Number(socioId)));
});

// JSON mal formado → 400, lo demás inesperado → 500
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo no es un JSON válido' });
  }
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servicio de multas' });
});

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

const PUERTO = process.env.PORT ?? 4002;
app.listen(PUERTO, (error) => {
  if (error) throw error; // Express 5: si el puerto está ocupado, el error llega aquí
  console.log(`Multas en http://localhost:${PUERTO}`);
});
