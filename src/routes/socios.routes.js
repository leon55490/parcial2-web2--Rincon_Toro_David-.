// src/routes/socios.routes.js
import { Router } from 'express';
import { param, query } from 'express-validator';
import * as controlador from '../controllers/prestamos.controller.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/auth.js';

const router = Router();

// El mismo socio o un BIBLIOTECARIO: la regla de "el mismo" se revisa en el service
router.get(
  '/:id/prestamos',
  autenticar,
  param('id').isInt({ min: 1 }).withMessage('El id debe ser un entero positivo').toInt(),
  query('estado').optional().isIn(['ACTIVO', 'DEVUELTO']).withMessage('estado debe ser ACTIVO o DEVUELTO'),
  validar,
  controlador.historialSocio
);

export default router;
