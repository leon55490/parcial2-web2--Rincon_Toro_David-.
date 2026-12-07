// src/middlewares/subirPortada.js — recibe la portada de un libro (multipart/form-data, campo "portada")
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { ErrorHttp } from '../errores.js';

export const CARPETA_PORTADAS = 'uploads/portadas';
const permitidos = ['image/jpeg', 'image/png', 'image/webp'];

const almacenamiento = multer.diskStorage({
  destination: CARPETA_PORTADAS, // con una ruta en texto, Multer crea la carpeta si no existe
  filename: (_req, file, cb) => {
    // Nombre aleatorio + extensión original: nunca confíes en el nombre que manda el cliente
    cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase());
  },
});

export const subirPortada = multer({
  storage: almacenamiento,
  limits: { fileSize: 1 * 1024 * 1024 }, // máximo 1 MB → si se pasa, MulterError LIMIT_FILE_SIZE (413)
  fileFilter: (_req, file, cb) => {
    // Solo imágenes: 415 Unsupported Media Type, respondido por el manejador de siempre
    if (!permitidos.includes(file.mimetype)) {
      return cb(new ErrorHttp(415, 'Solo se permiten imágenes JPG, PNG o WebP'));
    }
    cb(null, true);
  },
}).single('portada');
