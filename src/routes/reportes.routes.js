// src/routes/reportes.routes.js — reportes: solo BIBLIOTECARIO
import { Router } from 'express';
import * as controlador from '../controllers/reportes.controller.js';
import { autenticar, permitirRoles } from '../middlewares/auth.js';

const router = Router();

router.get('/mas-prestados', autenticar, permitirRoles('BIBLIOTECARIO'), controlador.masPrestados);

export default router;
