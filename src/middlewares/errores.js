// src/middlewares/errores.js — EL manejador de errores (4 parámetros, siempre al final).
// Es el ÚNICO lugar que convierte un error en respuesta: ningún caso esperado termina en 500
import multer from 'multer';
import { ErrorHttp } from '../errores.js';

export function manejadorErrores(err, req, res, next) {
  // Errores esperados del dominio (y de validar, autenticar, permitirRoles) → su código y su mensaje
  if (err instanceof ErrorHttp) {
    const cuerpo = { error: err.message };
    if (err.detalles) cuerpo.detalles = err.detalles;
    return res.status(err.codigo).json(cuerpo);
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
  // Multipart mal formado (cortado, sin cierre): Multer lo marca con storageErrors
  if (Array.isArray(err.storageErrors)) {
    return res.status(400).json({ error: 'El formulario multipart está mal formado' });
  }

  // Errores de express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo no es un JSON válido' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El cuerpo de la petición es demasiado grande' });
  }
  // Cualquier otro error del cliente que Express marca como exponible (4xx)
  if (err.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  // Inesperados → log completo para nosotros, 500 genérico para el cliente
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
}
