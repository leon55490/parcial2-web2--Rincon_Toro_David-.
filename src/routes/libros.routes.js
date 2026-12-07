// src/routes/libros.routes.js — validación de formato en la frontera
import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as controlador from '../controllers/libros.controller.js';
import { validar } from '../middlewares/validar.js';
import { autenticar, permitirRoles } from '../middlewares/auth.js';
import { subirPortada } from '../middlewares/subirPortada.js';

const router = Router();

router.get(
  '/',
  query('buscar').optional().isString(),
  query('disponibles').optional().isIn(['true', 'false']).withMessage('disponibles debe ser true o false'),
  query('pagina').optional().isInt({ min: 1 }).withMessage('pagina debe ser un entero ≥ 1'),
  query('porPagina').optional().isInt({ min: 1, max: 20 }).withMessage('porPagina va de 1 a 20'),
  validar,
  controlador.listar
);

router.get(
  '/:id',
  param('id').isInt({ min: 1 }).withMessage('El id debe ser un entero positivo').toInt(),
  validar,
  controlador.obtener
);

// Parcial 2: registrar libros es cosa del BIBLIOTECARIO (los GET siguen públicos)
router.post(
  '/',
  autenticar,
  permitirRoles('BIBLIOTECARIO'),
  body('titulo').trim().notEmpty().withMessage('El título es obligatorio'),
  body('autor').trim().notEmpty().withMessage('El autor es obligatorio'),
  body('isbn').trim().notEmpty().withMessage('El ISBN es obligatorio'),
  body('ejemplares').isInt({ min: 1, max: 50 }).withMessage('ejemplares va de 1 a 50').toInt(),
  validar,
  controlador.crear
);

// Parte 2: subir la portada (multipart/form-data, campo "portada"). Solo BIBLIOTECARIO
router.post(
  '/:id/portada',
  autenticar,
  permitirRoles('BIBLIOTECARIO'),
  param('id').isInt({ min: 1 }).withMessage('El id debe ser un entero positivo').toInt(),
  validar,
  subirPortada, // después de validar: no se guarda nada en disco para una petición mal formada
  controlador.subirPortada
);

export default router;
