// src/routes/auth.routes.js — rutas públicas de autenticación
import { Router } from 'express';
import { body } from 'express-validator';
import * as controlador from '../controllers/auth.controller.js';
import { validar } from '../middlewares/validar.js';

const router = Router();

router.post(
  '/login',
  body('email').trim().isEmail().withMessage('El email no es válido').toLowerCase(),
  body('password').isString().withMessage('La contraseña es obligatoria').bail().notEmpty().withMessage('La contraseña es obligatoria'),
  validar,
  controlador.login
);

router.post(
  '/registro',
  body('nombre').isString().withMessage('El nombre es obligatorio').bail().trim().notEmpty().withMessage('El nombre es obligatorio'),
  body('email').trim().isEmail().withMessage('El email no es válido').toLowerCase(),
  body('password')
    .isString()
    .withMessage('La contraseña debe tener mínimo 8 caracteres')
    .bail()
    .isLength({ min: 8 })
    .withMessage('La contraseña debe tener mínimo 8 caracteres'),
  validar,
  controlador.registro
);

export default router;
