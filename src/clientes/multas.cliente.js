// src/clientes/multas.cliente.js — el core le PIDE al servicio de multas que registre una, por HTTP
const BASE = process.env.MULTAS_URL ?? 'http://localhost:4002';

export async function registrarMulta({ prestamoId, socioId, diasRetraso }) {
  const respuesta = await fetch(`${BASE}/multas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-token-interno': process.env.TOKEN_INTERNO ?? '', // el secreto compartido
    },
    body: JSON.stringify({ prestamoId, socioId, diasRetraso }),
    signal: AbortSignal.timeout(3000), // la red puede no contestar nunca: 3 s y se aborta
  });

  if (!respuesta.ok) throw new Error(`multas respondió ${respuesta.status}`);
  return respuesta.json(); // { id, prestamoId, socioId, diasRetraso, monto }
}
