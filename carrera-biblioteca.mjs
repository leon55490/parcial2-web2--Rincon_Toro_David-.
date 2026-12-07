// carrera-biblioteca.mjs — 10 préstamos SIMULTÁNEOS del libro 5, que tiene 1 solo ejemplar.
// Uso: node carrera-biblioteca.mjs   (API en el puerto 4000, base recién sembrada)
// Parcial 2: el socio ya no va en el cuerpo, sale del token. Primero inician sesión Laura y Andrés.
const API = process.env.API ?? 'http://localhost:4000/api';
const libroId = 5;

async function token(email) {
  const r = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Socio123!' }),
  });
  if (!r.ok) throw new Error(`Login de ${email} falló (${r.status})`);
  return (await r.json()).token;
}
const tokens = await Promise.all([token('laura@ucaldas.edu.co'), token('andres@ucaldas.edu.co')]);

// Laura (1) y Andrés (2) piden el mismo libro al mismo tiempo, alternados
const peticiones = Array.from({ length: 10 }, (_, i) =>
  fetch(`${API}/prestamos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[i % 2]}` },
    body: JSON.stringify({ libroId }),
  }).then((r) => r.status));
const codigos = await Promise.all(peticiones);

const libro = await (await fetch(`${API}/libros/${libroId}`)).json();
const aceptados = codigos.filter((c) => c === 201).length;
const rechazados = codigos.filter((c) => c === 409).length;
console.log(`Aceptados: ${aceptados} · Rechazados: ${rechazados}`);
console.log(`Disponibles: ${libro.ejemplaresDisponibles}`);
