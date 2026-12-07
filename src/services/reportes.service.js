// src/services/reportes.service.js — los libros más prestados, con caché en Redis (Parte 4 · R)
import { prisma } from '../db.js';
import { leer, guardar } from '../cache.js';

export const CLAVE_MAS_PRESTADOS = 'reporte:mas-prestados';
const SEGUNDOS = 60;

// Los 3 libros con más préstamos (de cualquier estado): de mayor a menor y, si empatan, por libroId
async function masPrestados() {
  const grupos = await prisma.prestamo.groupBy({
    by: ['libroId'],
    _count: { _all: true },
    orderBy: [{ _count: { libroId: 'desc' } }, { libroId: 'asc' }],
    take: 3,
  });

  // Los títulos en UNA consulta (nada de N+1)
  const libros = await prisma.libro.findMany({
    where: { id: { in: grupos.map((g) => g.libroId) } },
    select: { id: true, titulo: true },
  });
  const tituloPorId = new Map(libros.map((l) => [l.id, l.titulo]));

  return grupos.map((g) => ({
    libroId: g.libroId,
    titulo: tituloPorId.get(g.libroId),
    prestamos: g._count._all,
  }));
}

// Se guarda 60 s en Redis: mientras tanto, nadie vuelve a molestar a PostgreSQL
export async function masPrestadosConCache() {
  try {
    const guardado = await leer(CLAVE_MAS_PRESTADOS);
    if (guardado) return { libros: JSON.parse(guardado), origen: 'cache' };
  } catch (err) {
    console.error('No se pudo leer la caché:', err.message); // Redis falló a mitad: se sigue sin él
  }

  const libros = await masPrestados();
  guardar(CLAVE_MAS_PRESTADOS, JSON.stringify(libros), SEGUNDOS).catch((err) =>
    console.error('No se pudo guardar en caché:', err.message)
  );
  return { libros, origen: 'postgres' };
}
