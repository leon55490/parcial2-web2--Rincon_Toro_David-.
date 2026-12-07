// src/middlewares/auth.js — Parcial 2 · Parte 1 (semana 8)
import jwt from 'jsonwebtoken';

// Autenticación: ¿quién eres? Verifica el token del header Authorization: Bearer <token>
export function autenticar(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token requerido' });
  }

  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    // La identidad queda disponible para lo que sigue: el socio SIEMPRE sale de aquí, nunca del cuerpo
    req.usuario = { id: payload.sub, rol: payload.rol };
    next();
  } catch {
    // Firma inválida, token mal formado o vencido
    return res.status(401).json({ error: 'Token inválido o vencido' });
  }
}

// Autorización: ¿tienes permiso? Va DESPUÉS de autenticar
export function permitirRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario.rol)) {
      // 403: sé quién eres, pero esto no te toca
      return res.status(403).json({ error: 'No tienes permisos para esta operación' });
    }
    next();
  };
}
