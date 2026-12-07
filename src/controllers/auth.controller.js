// src/controllers/auth.controller.js — traduce HTTP ↔ negocio
import * as servicio from '../services/auth.service.js';

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    res.json(await servicio.login({ email, password }));
  } catch (error) {
    next(error);
  }
}

export async function registro(req, res, next) {
  try {
    // Solo estos tres campos: si el cliente manda "rol", se ignora
    const { nombre, email, password } = req.body;
    res.status(201).json(await servicio.registrar({ nombre, email, password }));
  } catch (error) {
    next(error);
  }
}
