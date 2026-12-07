// src/errores.js — errores del dominio con código HTTP incorporado
// Los services lanzan estos atajos y nunca escriben un código HTTP: lo traduce el manejador único
export class ErrorHttp extends Error {
  constructor(codigo, mensaje, detalles) {
    super(mensaje);
    this.codigo = codigo;
    this.detalles = detalles; // opcional: los errores campo por campo de la validación
  }
}

// Atajos semánticos
export const datosInvalidos = (m = 'Datos inválidos', detalles) => new ErrorHttp(400, m, detalles);
export const noAutorizado = (m = 'No autenticado') => new ErrorHttp(401, m);
export const prohibido = (m = 'No tienes permisos para esta operación') => new ErrorHttp(403, m);
export const noEncontrado = (m = 'Recurso no encontrado') => new ErrorHttp(404, m);
export const conflicto = (m = 'Conflicto con el estado actual') => new ErrorHttp(409, m);
