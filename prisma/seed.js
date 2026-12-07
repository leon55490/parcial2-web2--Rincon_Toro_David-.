// prisma/seed.js — deja la base EXACTAMENTE como la pide el enunciado (ids incluidos).
// Empieza vaciando las tablas y reiniciando los contadores de id: se puede correr las veces que quieras.
import bcrypt from 'bcrypt';
import { prisma } from '../src/db.js';

const DIA = 24 * 60 * 60 * 1000;

async function main() {
	await prisma.$executeRaw`TRUNCATE "Prestamo", "Libro", "Socio" RESTART IDENTITY CASCADE`;

	// Parcial 2: las contraseñas se guardan con bcrypt, nunca en texto plano
	const hashSocio = await bcrypt.hash('Socio123!', 10);
	const hashBiblio = await bcrypt.hash('Biblio123!', 10);

	await prisma.socio.createMany({
		data: [
			{
				nombre: 'Laura Gómez',
				email: 'laura@ucaldas.edu.co',
				passwordHash: hashSocio,
				rol: 'SOCIO',
			},
			{
				nombre: 'Andrés Ríos',
				email: 'andres@ucaldas.edu.co',
				passwordHash: hashSocio,
				rol: 'SOCIO',
			},
			{
				nombre: 'Sofía Marín',
				email: 'sofia@ucaldas.edu.co',
				passwordHash: hashSocio,
				rol: 'SOCIO',
			},
			{
				nombre: 'Marta Ruiz',
				email: 'marta@ucaldas.edu.co',
				passwordHash: hashBiblio,
				rol: 'BIBLIOTECARIO',
			},
		],
	});

	await prisma.libro.createMany({
		data: [
			{
				titulo: 'Cien años de soledad',
				autor: 'Gabriel García Márquez',
				isbn: 'ISBN-001',
				ejemplaresTotales: 3,
				ejemplaresDisponibles: 3,
			},
			{
				titulo: 'El amor en los tiempos del cólera',
				autor: 'Gabriel García Márquez',
				isbn: 'ISBN-002',
				ejemplaresTotales: 2,
				ejemplaresDisponibles: 1,
			},
			{
				titulo: 'Clean Code',
				autor: 'Robert C. Martin',
				isbn: 'ISBN-003',
				ejemplaresTotales: 1,
				ejemplaresDisponibles: 0,
			},
			{
				titulo: 'Node.js Design Patterns',
				autor: 'Mario Casciaro',
				isbn: 'ISBN-004',
				ejemplaresTotales: 2,
				ejemplaresDisponibles: 1,
			},
			{
				titulo: 'La vorágine',
				autor: 'José Eustasio Rivera',
				isbn: 'ISBN-005',
				ejemplaresTotales: 1,
				ejemplaresDisponibles: 1,
			},
		],
	});

	// Sofía (3) tiene tres préstamos ACTIVO: libros 2, 3 y 4 (por eso tienen un ejemplar menos).
	// Parcial 2: dos ya están vencidos. Las fechas se calculan al sembrar; el préstamo dura 14 días.
	const ahora = Date.now();
	const prestamos = [
		{ libroId: 2, fechaLimite: new Date(ahora - 3 * DIA) }, // vencido hace 3 días
		{ libroId: 3, fechaLimite: new Date(ahora - 1 * DIA) }, // vencido hace 1 día
		{ libroId: 4, fechaLimite: new Date(ahora + 14 * DIA) }, // al día
	];
	for (const { libroId, fechaLimite } of prestamos) {
		await prisma.prestamo.create({
			data: {
				socioId: 3,
				libroId,
				fechaLimite,
				fechaPrestamo: new Date(fechaLimite.getTime() - 14 * DIA),
			},
		});
	}

	console.log(
		'Base sembrada: 4 socios (1 bibliotecaria), 5 libros y 3 préstamos activos (2 vencidos)'
	);
}

main()
	.catch((e) => {
		console.error(e);
		process.exit(1);
	})
	.finally(() => prisma.$disconnect());
