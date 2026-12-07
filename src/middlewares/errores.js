// src/middlewares/errores.js — EL manejador de errores (4 parámetros, siempre al final)
import multer from 'multer';
import { ErrorHttp } from '../errores.js';

export function manejadorErrores(err, req, res, next) {
  // Errores esperados del dominio → su código y su mensaje
  if (err instanceof ErrorHttp) {
    return res.status(err.codigo).json({ error: err.message });
  }
  // Errores de Multer (subida de archivos)
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'El archivo supera el máximo de 1 MB' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ error: `Se esperaba el campo "portada", pero llegó "${err.field}"` });
    }
    return res.status(400).json({ error: err.message });
  }
  // JSON mal formado en el cuerpo: es culpa del cliente, no un 500
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo no es un JSON válido' });
  }
  // Inesperados → log completo para nosotros, 500 genérico para el cliente
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
}
