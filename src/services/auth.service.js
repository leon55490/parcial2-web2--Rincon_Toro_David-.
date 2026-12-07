// src/services/auth.service.js — registro y login (Parcial 2 · Parte 1)
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import { conflicto, ErrorHttp } from '../errores.js';

// Lo que se puede mostrar de un socio: el passwordHash nunca sale en una respuesta
const publico = { id: true, nombre: true, email: true, rol: true };

export async function registrar({ nombre, email, password }) {
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    // Sin "rol": todo registro nuevo es SOCIO (el valor por defecto del esquema)
    return await prisma.socio.create({ data: { nombre, email, passwordHash }, select: publico });
  } catch (error) {
    // P2002: violación de @unique (el email). También cubre dos registros simultáneos
    if (error.code === 'P2002') throw conflicto('Ya existe una cuenta con ese email');
    throw error;
  }
}

export async function login({ email, password }) {
  const socio = await prisma.socio.findUnique({ where: { email } });

  // Mismo 401 y mismo mensaje si el email no existe o la clave falla:
  // no le damos pistas a un atacante sobre qué emails están registrados
  const credencialesMalas = new ErrorHttp(401, 'Credenciales inválidas');
  if (!socio) throw credencialesMalas;
  if (!(await bcrypt.compare(password, socio.passwordHash))) throw credencialesMalas;

  // El token lleva lo mínimo: el id del socio (sub) y su rol
  const token = jwt.sign({ sub: socio.id, rol: socio.rol }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRA ?? '4h',
  });

  return {
    token,
    socio: { id: socio.id, nombre: socio.nombre, email: socio.email, rol: socio.rol },
  };
}
