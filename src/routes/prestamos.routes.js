// src/routes/prestamos.routes.js
import { Router } from 'express';
import { body, param } from 'express-validator';
import * as controlador from '../controllers/prestamos.controller.js';
import { validar } from '../middlewares/validar.js';
import { autenticar, permitirRoles } from '../middlewares/auth.js';

const router = Router();

// Parcial 2: el préstamo es para quien trae el token. Si llega un socioId en el cuerpo, se ignora
router.post(
  '/',
  autenticar,
  body('libroId').isInt({ min: 1 }).withMessage('libroId debe ser un entero positivo').toInt(),
  validar,
  controlador.prestar
);

// Los préstamos del dueño del token (va antes de cualquier ruta con /:id)
router.get('/mios', autenticar, controlador.misPrestamos);

// Recibir una devolución: solo el BIBLIOTECARIO
router.patch(
  '/:id/devolucion',
  autenticar,
  permitirRoles('BIBLIOTECARIO'),
  param('id').isInt({ min: 1 }).withMessage('El id debe ser un entero positivo').toInt(),
  validar,
  controlador.devolver
);

export default router;
