// src/middlewares/auth.js — Parcial 2 · Parte 1 (semana 8)
// No responden por su cuenta: le pasan el error al manejador único con next(error)
import jwt from 'jsonwebtoken';
import { noAutorizado, prohibido } from '../errores.js';

// Autenticación: ¿quién eres? Verifica el token del header Authorization: Bearer <token>
export function autenticar(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(noAutorizado('Token requerido'));

  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    // La identidad queda disponible para lo que sigue: el socio SIEMPRE sale de aquí, nunca del cuerpo
    req.usuario = { id: payload.sub, rol: payload.rol };
    next();
  } catch {
    // Firma inválida, token mal formado o vencido
    next(noAutorizado('Token inválido o vencido'));
  }
}

// Autorización: ¿tienes permiso? Va SIEMPRE después de autenticar (usa req.usuario)
export function permitirRoles(...roles) {
  return (req, res, next) => {
    // 403: sé quién eres, pero esto no te toca
    if (!roles.includes(req.usuario?.rol)) return next(prohibido());
    next();
  };
}
