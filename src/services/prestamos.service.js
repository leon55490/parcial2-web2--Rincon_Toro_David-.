// src/services/prestamos.service.js — las reglas de negocio de los préstamos
import { prisma } from '../db.js';
import { conflicto, noEncontrado } from '../errores.js';
import { notificarBibliotecarios, notificarSocio } from '../tiemporeal.js';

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

  // Parte 2: solo el dueño del préstamo se entera (su sala socio:<id>), después del commit.
  // La multa la calcula el servicio de multas en la Parte 3; por ahora no hay
  notificarSocio(prestamo.socioId, 'prestamo:devuelto', {
    id: prestamo.id,
    libroId: prestamo.libroId,
    multa: null,
  });

  return prestamo;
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
