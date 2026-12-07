// src/middlewares/validar.js
// Recoge los errores de validación y los entrega al manejador único como un 400 con detalles
import { validationResult } from 'express-validator';
import { datosInvalidos } from '../errores.js';

// Los id son INTEGER de PostgreSQL: más allá de este valor la base fallaría (y sería un 500)
export const ID = { min: 1, max: 2147483647 };

export function validar(req, res, next) {
  const errores = validationResult(req);
  if (!errores.isEmpty()) {
    const detalles = errores.array().map((e) => ({ campo: e.path, mensaje: e.msg }));
    return next(datosInvalidos('Datos inválidos', detalles));
  }
  next();
}
