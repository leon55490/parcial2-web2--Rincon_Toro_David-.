// src/services/prestamos.service.js — las reglas de negocio de los préstamos
import { prisma } from '../db.js';
import { conflicto, noEncontrado } from '../errores.js';
import { notificarBibliotecarios, notificarSocio } from '../tiemporeal.js';
import { registrarMulta } from '../clientes/multas.cliente.js';
import { borrar } from '../cache.js';
import { CLAVE_MAS_PRESTADOS } from './reportes.service.js';

const DIA = 24 * 60 * 60 * 1000;
const MAX_ACTIVOS = 3;

export async function prestar(socioId, libroId) {
  const prestamo = await prisma.$transaction(async (tx) => {
    const socio = await tx.socio.findUnique({ where: { id: socioId } });
    if (!socio) throw noEncontrado('Socio no encontrado');

    const libro = await tx.libro.findUnique({ where: { id: libroId } });
    if (!libro) throw noEncontrado('Libro no encontrado');

    const activos = await tx.prestamo.count({ where: { socioId, estado: 'ACTIVO' } });
    if (activos >= MAX_ACTIVOS) throw conflicto(`El socio ya tiene ${MAX_ACTIVOS} préstamos activos`);

    // La condición viaja DENTRO del UPDATE: la base revisa y descuenta en un solo paso,
    // aunque lleguen 10 peticiones a la vez por el último ejemplar
    const { count } = await tx.libro.updateMany({
      where: { id: libroId, ejemplaresDisponibles: { gt: 0 } },
      data: { ejemplaresDisponibles: { decrement: 1 } },
    });
    if (count === 0) throw conflicto(`No quedan ejemplares disponibles de "${libro.titulo}"`);

    return tx.prestamo.create({
      data: { socioId, libroId, fechaLimite: new Date(Date.now() + 14 * DIA) },
      include: { libro: { select: { id: true, titulo: true } } },
    });
  });

  // Parte 2: el aviso va DESPUÉS del commit (si la transacción falló, nunca llega aquí)
  notificarBibliotecarios('prestamo:nuevo', {
    id: prestamo.id,
    socioId: prestamo.socioId,
    libroId: prestamo.libroId,
    fechaLimite: prestamo.fechaLimite,
  });

  // Parte 4: un préstamo nuevo cambia el reporte → se borra la clave (también después del commit)
  borrar(CLAVE_MAS_PRESTADOS).catch((err) =>
    console.error('No se pudo invalidar la caché del reporte:', err.message)
  );

  return prestamo;
}

export async function devolver(id) {
  const prestamo = await prisma.$transaction(async (tx) => {
    const previo = await tx.prestamo.findUnique({ where: { id } });
    if (!previo) throw noEncontrado('Préstamo no encontrado');

    // Mismo patrón: solo cambia si sigue ACTIVO (dos devoluciones simultáneas → una gana)
    const { count } = await tx.prestamo.updateMany({
      where: { id, estado: 'ACTIVO' },
      data: { estado: 'DEVUELTO', fechaDevolucion: new Date() },
    });
    if (count === 0) throw conflicto('El préstamo ya fue devuelto');

    await tx.libro.update({
      where: { id: previo.libroId },
      data: { ejemplaresDisponibles: { increment: 1 } },
    });

    return tx.prestamo.findUnique({ where: { id } });
  });

  // Parte 3: la multa se calcula DESPUÉS del commit. Pase lo que pase con multas,
  // la devolución no se deshace: el libro ya volvió al estante
  const multa = await calcularMulta(prestamo);

  // Parte 2: solo el dueño del préstamo se entera (su sala socio:<id>), después del commit
  notificarSocio(prestamo.socioId, 'prestamo:devuelto', {
    id: prestamo.id,
    libroId: prestamo.libroId,
    multa,
  });

  return { ...prestamo, multa };
}

// Días COMPLETOS entre fechaLimite y fechaDevolucion, redondeados hacia abajo
function diasDeRetraso({ fechaLimite, fechaDevolucion }) {
  return Math.max(0, Math.floor((fechaDevolucion - fechaLimite) / DIA));
}

// null si llegó a tiempo; la multa registrada; o { pendiente: true } si multas falló
async function calcularMulta(prestamo) {
  const diasRetraso = diasDeRetraso(prestamo);
  if (diasRetraso === 0) return null;

  try {
    const { id, monto } = await registrarMulta({
      prestamoId: prestamo.id,
      socioId: prestamo.socioId,
      diasRetraso,
    });
    return { id, diasRetraso, monto };
  } catch (err) {
    // Caído, lento (timeout de 3 s) o con error: queda en el log y la respuesta sigue siendo 200
    console.error(`No se pudo registrar la multa del préstamo ${prestamo.id}:`, err.message);
    return { pendiente: true, diasRetraso };
  }
}

// Parcial 2: un SOCIO solo ve su propio historial; el de otro "no existe" para él (404, no 403)
export async function historialSocio(socioId, estado, usuario) {
  if (usuario && usuario.rol !== 'BIBLIOTECARIO' && usuario.id !== socioId) {
    throw noEncontrado('Socio no encontrado');
  }

  const socio = await prisma.socio.findUnique({ where: { id: socioId } });
  if (!socio) throw noEncontrado('Socio no encontrado');

  return prestamosDe(socioId, estado);
}

// Los préstamos de un socio, del más reciente al más antiguo, cada uno con su libro.
// Una sola consulta con include: nada de N+1
export function prestamosDe(socioId, estado) {
  return prisma.prestamo.findMany({
    where: { socioId, estado: estado || undefined },
    orderBy: [{ fechaPrestamo: 'desc' }, { id: 'desc' }],
    include: { libro: { select: { id: true, titulo: true, autor: true } } },
  });
}
